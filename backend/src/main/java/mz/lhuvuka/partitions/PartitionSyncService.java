package mz.lhuvuka.partitions;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Sincroniza uma repartição com a versão actual do sistema: arranca-a de novo com o programa do
 * principal, que cria as tabelas e colunas em falta. Não copia nem apaga dados.
 */
@Service
public class PartitionSyncService {
  private static final int TIMEOUT_SECONDS = 180;

  public record State(boolean needed, String message) {}

  private final PartitionService partitionService;
  private final SystemPartitionRepository partitions;
  private final PartitionRuntime runtime;
  private final SystemBuild build;
  private final String username;
  private final String password;
  private final Set<Long> running = ConcurrentHashMap.newKeySet();

  public PartitionSyncService(
      PartitionService partitionService,
      SystemPartitionRepository partitions,
      PartitionRuntime runtime,
      SystemBuild build,
      @Value("${spring.datasource.username}") String username,
      @Value("${spring.datasource.password}") String password) {
    this.partitionService = partitionService;
    this.partitions = partitions;
    this.runtime = runtime;
    this.build = build;
    this.username = username;
    this.password = password;
  }

  public State check(Long id) {
    SystemPartition partition = find(id);
    if (build.current().equals(versionOf(partition))) {
      return new State(false, "Está tudo conforme, não há necessidade de sincronizar.");
    }
    return runtime.externalUrl(partition.getDatabaseName()) != null
        ? new State(false, "Esta repartição tem serviço próprio: para a actualizar, publique de "
            + "novo esse serviço no Render.")
        : new State(true, "Esta repartição ainda não tem as últimas actualizações do sistema.");
  }

  /** Uma repartição inactiva é arrancada só para sincronizar e volta a ficar inactiva. */
  public State sync(Long id) {
    if (!check(id).needed()) {
      return check(id);
    }
    if (!running.add(id)) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Esta repartição já está a ser sincronizada");
    }
    try {
      restartAndWait(find(id));
      return new State(false, "Repartição sincronizada com sucesso.");
    } finally {
      running.remove(id);
    }
  }

  private void restartAndWait(SystemPartition partition) {
    if (partition.getPort() == null) {
      partition.setPort(runtime.allocatePort());
      partition = partitions.save(partition);
    }
    String database = partition.getDatabaseName();
    runtime.stop(database);
    if (runtime.reachable(partition.getPort())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT,
          "Há um processo antigo desta repartição na porta " + partition.getPort()
              + ". Termine-o (ou reinicie o computador) e tente de novo.");
    }
    try {
      runtime.start(partition);
      for (int second = 0; second < TIMEOUT_SECONDS; second++) {
        if (build.current().equals(versionOf(partition))) {
          return;
        }
        if (!runtime.launched(database)) {
          break;
        }
        Thread.sleep(1000);
      }
      throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
          "A repartição não concluiu a sincronização. Veja o ficheiro partitions/" + database
              + "/backend.log");
    } catch (InterruptedException exception) {
      Thread.currentThread().interrupt();
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE, "A sincronização foi interrompida");
    } finally {
      // Relê o estado: pode ter sido activada enquanto sincronizava.
      if (!partitions.findById(partition.getId()).map(SystemPartition::isActive).orElse(false)) {
        runtime.stop(database);
      }
    }
  }

  /** Versão gravada pela repartição; nulo se nunca arrancou com esta funcionalidade. */
  private String versionOf(SystemPartition partition) {
    try (Connection connection = DriverManager.getConnection(
            partitionService.urlFor(partition.getDatabaseName()), username, password);
        Statement statement = connection.createStatement();
        ResultSet rows = statement.executeQuery("SELECT fingerprint FROM system_build WHERE id = 1")) {
      return rows.next() ? rows.getString(1) : null;
    } catch (SQLException exception) {
      if ("42P01".equals(exception.getSQLState())) {
        return null; // a tabela ainda não existe
      }
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
          "Não foi possível ligar à base de dados da repartição");
    }
  }

  private SystemPartition find(Long id) {
    if (partitionService.instance().partition()) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Um sistema repartido não pode gerir repartições");
    }
    return partitions.findById(id).orElseThrow(
        () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "A repartição não foi encontrada"));
  }
}
