package mz.lhuvuka.license;

import java.security.SecureRandom;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Licença anual. Vive no sistema principal; cada repartição (que recebe CACOIN_LICENSE_DB_URL) lê a
 * do principal, por isso expiram juntas. Usa sempre a data real: o «ano do sistema» não conta.
 */
@Service
public class LicenseService {
  private static final Logger LOG = LoggerFactory.getLogger(LicenseService.class);
  private static final ZoneId ZONE = ZoneId.of("Africa/Maputo");
  private static final long CACHE_MILLIS = 15_000L;
  private static final int FEE = 4000;

  /**
   * state: NOT_CONFIGURED, MISSING, CLOCK, ACTIVE, WARNING, URGENT, CRITICAL ou EXPIRED.
   */
  public record Status(
      String state, boolean locked, boolean partition, String installationId, String institution,
      LocalDate validUntil, Long daysLeft, int annualFee) {}

  private final LicenseStateRepository states;
  private final LicenseHistoryRepository history;
  private final String mainUrl;
  private final String username;
  private final String password;

  private volatile Status cached;
  private volatile long loadedAt;

  public LicenseService(
      LicenseStateRepository states,
      LicenseHistoryRepository history,
      @Value("${CACOIN_LICENSE_DB_URL:}") String mainUrl,
      @Value("${spring.datasource.username}") String username,
      @Value("${spring.datasource.password}") String password) {
    this.states = states;
    this.history = history;
    this.mainUrl = mainUrl;
    this.username = username;
    this.password = password;
  }

  private boolean partition() {
    return !mainUrl.isBlank();
  }

  public Status status() {
    Status current = cached;
    long now = System.currentTimeMillis();
    if (current != null && now - loadedAt < CACHE_MILLIS
        // à meia-noite o estado muda: não se guarda de um dia para o outro
        && LocalDate.now(ZONE).equals(LocalDate.ofInstant(Instant.ofEpochMilli(loadedAt), ZONE))) {
      return current;
    }
    return refresh();
  }

  public boolean locked() {
    return status().locked();
  }

  /** No último mês (ou sem licença válida) não se recua o ano do sistema. */
  public boolean rollbackBlocked() {
    Status status = refresh();
    return !"NOT_CONFIGURED".equals(status.state())
        && (status.locked() || status.daysLeft() == null || status.daysLeft() <= 30);
  }

  private synchronized Status refresh() {
    Status status = evaluate();
    cached = status;
    loadedAt = System.currentTimeMillis();
    return status;
  }

  private Status evaluate() {
    if (LicenseKeys.PUBLIC_KEY.isBlank()) {
      LOG.warn("Licença não configurada: falta a chave pública em LicenseKeys");
      return new Status("NOT_CONFIGURED", false, partition(), null, null, null, null, FEE);
    }
    LicenseState state = partition() ? mainState() : ownState();
    LocalDate real = LocalDate.now(ZONE);
    LocalDate seen = state.getLastSeen();
    boolean clockBack = seen != null && real.isBefore(seen.minusDays(2));
    LocalDate today = seen != null && seen.isAfter(real) ? seen : real;
    if (!partition() && (seen == null || real.isAfter(seen))) {
      state.setLastSeen(real);
      states.save(state);
    }
    LicenseToken token = read(state);
    if (token == null) {
      return new Status(
          "MISSING", true, partition(), state.getInstallationId(), null, null, null, FEE);
    }
    LicenseToken.Stage stage = LicenseToken.stage(today, token.validUntil());
    String name = clockBack ? "CLOCK" : stage.name();
    return new Status(
        name, clockBack || stage == LicenseToken.Stage.EXPIRED, partition(),
        state.getInstallationId(), token.institution(), token.validUntil(),
        ChronoUnit.DAYS.between(today, token.validUntil()), FEE);
  }

  /** Código guardado, se for autêntico e desta instalação. */
  private LicenseToken read(LicenseState state) {
    if (state.getCode() == null) return null;
    try {
      LicenseToken token = LicenseToken.verify(state.getCode(), LicenseKeys.PUBLIC_KEY);
      return token.installationId().equals(state.getInstallationId()) ? token : null;
    } catch (IllegalArgumentException invalid) {
      return null;
    }
  }

  private LicenseState ownState() {
    return states.findById(LicenseState.SINGLE_ID).orElseGet(() -> {
      byte[] bytes = new byte[6];
      new SecureRandom().nextBytes(bytes);
      String hex = java.util.HexFormat.of().withUpperCase().formatHex(bytes);
      LicenseState state = new LicenseState();
      state.setInstallationId(
          "CCN-" + hex.substring(0, 4) + "-" + hex.substring(4, 8) + "-" + hex.substring(8));
      return states.save(state);
    });
  }

  private LicenseState mainState() {
    LicenseState state = new LicenseState();
    try (Connection connection = DriverManager.getConnection(mainUrl, username, password);
        Statement statement = connection.createStatement();
        ResultSet row = statement.executeQuery(
            "SELECT installation_id, code, last_seen FROM license_state WHERE id = 1")) {
      if (row.next()) {
        state.setInstallationId(row.getString(1));
        state.setCode(row.getString(2));
        state.setLastSeen(row.getObject(3, LocalDate.class));
      }
    } catch (SQLException error) {
      // sem acesso ao principal não há licença: a repartição depende dele
      LOG.warn("Não foi possível ler a licença do sistema principal: {}", error.getMessage());
    }
    return state;
  }

  /** A assinatura é a autorização: só o gerador produz códigos aceites. */
  public synchronized Status activate(String code) {
    if (partition()) {
      throw bad("Active a licença no sistema principal; as repartições dependem dele");
    }
    if (LicenseKeys.PUBLIC_KEY.isBlank()) {
      throw bad("O licenciamento ainda não está configurado nesta instalação");
    }
    LicenseToken token;
    try {
      token = LicenseToken.verify(code, LicenseKeys.PUBLIC_KEY);
    } catch (IllegalArgumentException invalid) {
      throw bad(invalid.getMessage());
    }
    LicenseState state = ownState();
    if (!token.installationId().equals(state.getInstallationId())) {
      throw bad("Esta licença pertence a outra instalação");
    }
    LocalDate real = LocalDate.now(ZONE);
    if (real.isAfter(token.validUntil())) {
      throw bad("Esta licença já expirou");
    }
    LicenseToken current = read(state);
    if (current != null && (token.issuedAt() < current.issuedAt()
        || token.validUntil().isBefore(current.validUntil()))) {
      throw bad("Já existe uma licença mais recente activada");
    }
    // Só um código novo repõe a data vista (para não se repetir um antigo depois de atrasar o relógio).
    if (current == null || token.issuedAt() > current.issuedAt()) {
      state.setCode(code.replaceAll("\\s", ""));
      state.setLastSeen(real);
      states.save(state);
      LicenseHistory entry = new LicenseHistory();
      entry.setSerial(token.serial());
      entry.setValidUntil(token.validUntil());
      entry.setAmount(token.amount());
      entry.setActivatedAt(Instant.now());
      history.save(entry);
    }
    return refresh();
  }

  public List<LicenseHistory> history() {
    return history.findAllByOrderByIdDesc();
  }

  private static ResponseStatusException bad(String message) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }
}
