package mz.lhuvuka.partitions;

import java.io.IOException;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.stream.Stream;
import java.util.zip.ZipFile;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Versão do programa (impressão digital das classes). Cada sistema, principal ou repartição, grava
 * na sua base a versão com que arrancou; assim sabe-se que repartições ainda não têm as
 * actualizações do principal.
 */
@Component
@Order(99)
public class SystemBuild implements ApplicationRunner {
  private final JdbcTemplate jdbc;
  private final String current = fingerprint(System.getProperty("java.class.path"));

  public SystemBuild(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public String current() {
    return current;
  }

  /** Só corre depois de o arranque criar as tabelas e colunas em falta. */
  @Override
  public void run(ApplicationArguments args) {
    jdbc.execute("CREATE TABLE IF NOT EXISTS system_build ("
        + "id BIGINT PRIMARY KEY, fingerprint VARCHAR(64) NOT NULL, started_at TIMESTAMPTZ)");
    jdbc.update("INSERT INTO system_build (id, fingerprint, started_at) VALUES (1, ?, now()) "
        + "ON CONFLICT (id) DO UPDATE SET fingerprint = EXCLUDED.fingerprint, started_at = now()",
        current);
  }

  /** O jar executável, ou as pastas de classes quando se corre pelo IDE ou pelo Maven. */
  static String fingerprint(String classPath) {
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      List<Path> entries = Stream.of(classPath.split(File.pathSeparator)).map(Path::of).toList();
      List<Path> folders = entries.stream().filter(Files::isDirectory).toList();
      if (folders.isEmpty()) {
        // Pelo conteúdo de cada ficheiro: recompilar sem alterações não muda a versão.
        for (Path jar : entries) {
          try (ZipFile zip = new ZipFile(jar.toFile())) {
            zip.stream().map(entry -> entry.getName() + ':' + entry.getCrc()).sorted()
                .forEach(line -> digest.update(line.getBytes(StandardCharsets.UTF_8)));
          }
        }
      } else {
        for (Path folder : folders) {
          try (Stream<Path> files = Files.walk(folder)) {
            for (Path file : files.filter(Files::isRegularFile).sorted().toList()) {
              digest.update(folder.relativize(file).toString().getBytes(StandardCharsets.UTF_8));
              digest.update(Files.readAllBytes(file));
            }
          }
        }
      }
      return String.format("%064x", new java.math.BigInteger(1, digest.digest()));
    } catch (IOException | NoSuchAlgorithmException exception) {
      throw new IllegalStateException("Não foi possível identificar a versão do sistema", exception);
    }
  }
}
