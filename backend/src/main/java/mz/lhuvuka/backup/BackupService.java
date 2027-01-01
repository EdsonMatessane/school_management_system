package mz.lhuvuka.backup;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.sql.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.*;
import javax.sql.DataSource;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.env.Environment;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.util.FileSystemUtils;

/**
 * Backup completo: todas as tabelas do esquema (descobertas na própria base de dados) e todas as
 * pastas declaradas em cacoin.storage.*. Funcionalidades novas entram sem alterar este código,
 * desde que guardem os ficheiros numa pasta declarada em cacoin.storage no application.yml.
 */
@Service
public class BackupService {
  static final ZoneId ZONE = ZoneId.of("Africa/Maputo");

  public record Info(String id, String createdAt, String author, String method) {}

  public record Manifest(String app, Info info, Set<String> tables, Set<String> roots,
      Map<String, Long> sequences) {}

  public record Job(String key, String type, int percent, String state, String message) {}

  private final DataSource dataSource;
  private final Environment environment;
  private final ObjectMapper json;
  private final Path home;
  private final ExecutorService worker = Executors.newSingleThreadExecutor();
  private volatile Job job;

  public BackupService(DataSource dataSource, Environment environment, ObjectMapper json) {
    this.dataSource = dataSource;
    this.environment = environment;
    this.json = json;
    this.home = Path.of(environment.getProperty("cacoin.backup.root", "./data/backups"))
        .toAbsolutePath().normalize();
  }

  public Job job(String key) {
    Job current = job;
    return current != null && current.key().equals(key) ? current : null;
  }

  public synchronized Job startBackup(String author, String method) {
    return start("BACKUP", key -> create(key, author, method));
  }

  /** Restaura o ficheiro dado; se for temporário (upload), é apagado no fim. */
  public synchronized Job startRestore(Path file, boolean temporary) {
    return start("RESTORE", key -> {
      try {
        restore(key, file);
      } finally {
        if (temporary) Files.deleteIfExists(file);
      }
    });
  }

  private interface Work {
    void run(String key) throws Exception;
  }

  private Job start(String type, Work work) {
    if (job != null && job.state().equals("RUNNING")) {
      throw new IllegalStateException("Já existe um backup ou actualização em curso");
    }
    Job started = new Job(UUID.randomUUID().toString(), type, 0, "RUNNING", "");
    job = started;
    worker.submit(() -> {
      try {
        work.run(started.key());
        job = new Job(started.key(), type, 100, "DONE", "");
      } catch (Exception error) {
        LoggerFactory.getLogger(BackupService.class).error("Falha no backup", error);
        job = new Job(started.key(), type, job.percent(), "FAILED", String.valueOf(error.getMessage()));
      }
    });
    return started;
  }

  private void progress(String key, long done, long total) {
    job = new Job(key, job.type(), (int) Math.min(99, done * 100 / Math.max(1, total)), "RUNNING", "");
  }

  public Path file(String id) {
    if (!id.matches("\\d{6}(-\\d+)?")) throw new IllegalArgumentException("Backup inválido");
    Path file = home.resolve("backup-" + id + ".zip");
    if (!Files.isRegularFile(file)) throw new IllegalArgumentException("Backup não encontrado");
    return file;
  }

  public Path temporaryFile() throws IOException {
    Files.createDirectories(home);
    return Files.createTempFile(home, "upload-", ".tmp");
  }

  public List<Info> list() throws IOException {
    if (!Files.isDirectory(home)) return List.of();
    List<Info> result = new ArrayList<>();
    try (var files = Files.newDirectoryStream(home, "backup-*.zip")) {
      for (Path file : files) {
        try (ZipFile zip = new ZipFile(file.toFile())) {
          result.add(manifest(zip).info());
        } catch (IOException ignored) {
          // ficheiro danificado: não aparece na tabela
        }
      }
    }
    result.sort(Comparator.comparing(Info::createdAt).reversed());
    return result;
  }

  private Manifest manifest(ZipFile zip) throws IOException {
    ZipEntry entry = zip.getEntry("manifest.json");
    if (entry == null) throw new IOException("O ficheiro não é um backup do sistema");
    try (InputStream in = zip.getInputStream(entry)) {
      Manifest manifest = json.readValue(in, Manifest.class);
      if (!"cacoin".equals(manifest.app())) throw new IOException("Backup de outro sistema");
      return manifest;
    }
  }

  private Map<String, Path> roots() {
    Map<String, Path> roots = new TreeMap<>();
    Binder.get(environment).bind("cacoin.storage", Bindable.mapOf(String.class, String.class))
        .ifBound(map -> map.forEach(
            (name, path) -> roots.put(name, Path.of(path).toAbsolutePath().normalize())));
    return roots;
  }

  private void create(String key, String author, String method) throws Exception {
    Files.createDirectories(home);
    ZonedDateTime now = ZonedDateTime.now(ZONE);
    String base = "%02d%d".formatted(now.getMonthValue(), now.getYear());
    String id = base;
    for (int n = 2; Files.exists(home.resolve("backup-" + id + ".zip")); n++) id = base + "-" + n;

    Map<String, Path> roots = roots();
    Map<String, Path> files = new LinkedHashMap<>();
    for (var root : roots.entrySet()) {
      if (!Files.isDirectory(root.getValue())) continue;
      try (var walk = Files.walk(root.getValue())) {
        walk.filter(Files::isRegularFile).filter(file -> !file.startsWith(home)).forEach(
            file -> files.put("files/" + root.getKey() + "/"
                + root.getValue().relativize(file).toString().replace('\\', '/'), file));
      }
    }

    Path temporary = home.resolve("backup-" + id + ".tmp");
    try (Connection db = dataSource.getConnection();
        ZipOutputStream zip = new ZipOutputStream(Files.newOutputStream(temporary))) {
      int isolation = db.getTransactionIsolation();
      db.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
      db.setAutoCommit(false);
      try {
        List<String> tables = tables(db);
        long total = tables.size() + files.size();
        long done = 0;
        for (String table : tables) {
          zip.putNextEntry(new ZipEntry("data/" + table + ".jsonl"));
          try (Statement statement = db.createStatement()) {
            statement.setFetchSize(200);
            try (ResultSet rows = statement.executeQuery(
                "SELECT to_jsonb(t)::text FROM " + quote(table) + " t")) {
              while (rows.next()) {
                zip.write((rows.getString(1) + "\n").getBytes(StandardCharsets.UTF_8));
              }
            }
          }
          progress(key, ++done, total);
        }
        for (var file : files.entrySet()) {
          zip.putNextEntry(new ZipEntry(file.getKey()));
          Files.copy(file.getValue(), zip);
          progress(key, ++done, total);
        }
        Map<String, Long> sequences = new TreeMap<>();
        try (Statement statement = db.createStatement();
            ResultSet rows = statement.executeQuery("SELECT sequencename, last_value FROM pg_sequences "
                + "WHERE schemaname = current_schema() AND last_value IS NOT NULL")) {
          while (rows.next()) sequences.put(rows.getString(1), rows.getLong(2));
        }
        zip.putNextEntry(new ZipEntry("manifest.json"));
        zip.write(json.writeValueAsBytes(new Manifest("cacoin",
            new Info(id, now.toOffsetDateTime().toString(), author, method),
            new TreeSet<>(tables), roots.keySet(), sequences)));
      } finally {
        db.rollback();
        db.setAutoCommit(true);
        db.setTransactionIsolation(isolation);
      }
    } catch (Exception error) {
      Files.deleteIfExists(temporary);
      throw error;
    }
    Files.move(temporary, home.resolve("backup-" + id + ".zip"), StandardCopyOption.ATOMIC_MOVE);
  }

  /** A base de dados é reposta numa só transacção: se algo falhar, nada muda. */
  private void restore(String key, Path file) throws Exception {
    Map<String, Path> roots = roots();
    Map<String, Path> staged = new LinkedHashMap<>();
    try (ZipFile zip = new ZipFile(file.toFile()); Connection db = dataSource.getConnection()) {
      Manifest manifest = manifest(zip);
      for (String name : manifest.roots()) {
        Path root = roots.get(name);
        if (root == null) continue;
        Files.createDirectories(root.getParent());
        staged.put(name, Files.createTempDirectory(root.getParent(), ".restore-"));
      }
      for (ZipEntry entry : Collections.list(zip.entries())) {
        String[] parts = entry.getName().split("/", 3);
        if (parts.length < 3 || !parts[0].equals("files") || !staged.containsKey(parts[1])) continue;
        Path target = staged.get(parts[1]).resolve(parts[2]).normalize();
        if (!target.startsWith(staged.get(parts[1]))) throw new IOException("Caminho inválido");
        Files.createDirectories(target.getParent());
        try (InputStream in = zip.getInputStream(entry)) {
          Files.copy(in, target);
        }
      }

      db.setAutoCommit(false);
      try (Statement statement = db.createStatement()) {
        List<String> tables = tables(db);
        List<String[]> keys = new ArrayList<>();
        try (ResultSet rows = statement.executeQuery(
            "SELECT conrelid::regclass::text, quote_ident(conname), pg_get_constraintdef(oid) "
                + "FROM pg_constraint WHERE contype = 'f' "
                + "AND connamespace = current_schema()::regnamespace")) {
          while (rows.next()) {
            keys.add(new String[] {rows.getString(1), rows.getString(2), rows.getString(3)});
          }
        }
        for (String[] fk : keys) statement.execute("ALTER TABLE " + fk[0] + " DROP CONSTRAINT " + fk[1]);
        if (!tables.isEmpty()) {
          statement.execute("TRUNCATE " + String.join(", ", tables.stream().map(this::quote).toList())
              + " RESTART IDENTITY");
        }
        int done = 0;
        for (String table : tables) {
          ZipEntry entry = zip.getEntry("data/" + table + ".jsonl");
          if (entry != null) load(db, table, zip.getInputStream(entry));
          progress(key, ++done, tables.size() + 2);
        }
        for (String[] fk : keys) {
          statement.execute("ALTER TABLE " + fk[0] + " ADD CONSTRAINT " + fk[1] + " " + fk[2]);
        }
        try (PreparedStatement setval = db.prepareStatement(
            "SELECT setval(c.oid, ?) FROM pg_class c WHERE c.relkind = 'S' AND c.relname = ? "
                + "AND c.relnamespace = current_schema()::regnamespace")) {
          for (var sequence : manifest.sequences().entrySet()) {
            setval.setLong(1, sequence.getValue());
            setval.setString(2, sequence.getKey());
            setval.execute();
          }
        }
        db.commit();
      } catch (Exception error) {
        db.rollback();
        throw error;
      } finally {
        db.setAutoCommit(true);
      }

      for (var folder : staged.entrySet()) {
        Path root = roots.get(folder.getKey());
        Path old = root.resolveSibling(root.getFileName() + ".old-" + System.currentTimeMillis());
        if (Files.exists(root)) Files.move(root, old);
        Files.move(folder.getValue(), root);
        FileSystemUtils.deleteRecursively(old);
      }
    } finally {
      for (Path folder : staged.values()) FileSystemUtils.deleteRecursively(folder);
    }
  }

  private void load(Connection db, String table, InputStream data) throws Exception {
    try (BufferedReader reader =
        new BufferedReader(new InputStreamReader(data, StandardCharsets.UTF_8))) {
      String line = reader.readLine();
      if (line == null) return;
      // Só colunas existentes nos dois lados: colunas novas ficam com o valor por omissão.
      List<String> columns = new ArrayList<>();
      try (PreparedStatement query = db.prepareStatement(
          "SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() "
              + "AND table_name = ? AND is_generated = 'NEVER' "
              + "AND column_name IN (SELECT jsonb_object_keys(?::jsonb))")) {
        query.setString(1, table);
        query.setString(2, line);
        try (ResultSet rows = query.executeQuery()) {
          while (rows.next()) columns.add(quote(rows.getString(1)));
        }
      }
      String list = String.join(", ", columns);
      try (PreparedStatement insert = db.prepareStatement("INSERT INTO " + quote(table) + " (" + list
          + ") OVERRIDING SYSTEM VALUE SELECT " + list + " FROM jsonb_populate_record(NULL::"
          + quote(table) + ", ?::jsonb)")) {
        int pending = 0;
        for (; line != null; line = reader.readLine()) {
          insert.setString(1, line);
          insert.addBatch();
          if (++pending % 500 == 0) insert.executeBatch();
        }
        insert.executeBatch();
      }
    }
  }

  private List<String> tables(Connection db) throws SQLException {
    List<String> tables = new ArrayList<>();
    try (Statement statement = db.createStatement();
        ResultSet rows = statement.executeQuery(
            "SELECT tablename FROM pg_tables WHERE schemaname = current_schema() ORDER BY 1")) {
      while (rows.next()) tables.add(rows.getString(1));
    }
    return tables;
  }

  private String quote(String name) {
    return "\"" + name.replace("\"", "\"\"") + "\"";
  }

  @Scheduled(cron = "0 0 3 1 * *", zone = "Africa/Maputo")
  public void monthly() {
    maintain();
  }

  /** Limpa os backups expirados e recupera o automático do mês se o servidor estava desligado. */
  @Scheduled(initialDelay = 90_000, fixedDelay = 3_600_000)
  public synchronized void maintain() {
    try {
      ZonedDateTime now = ZonedDateTime.now(ZONE);
      boolean exists = false;
      for (Info info : list()) {
        OffsetDateTime date = OffsetDateTime.parse(info.createdAt());
        // Anos anteriores saem a 1 de Janeiro; o de Dezembro só quando Janeiro terminar.
        boolean december = date.getYear() == now.getYear() - 1
            && date.getMonthValue() == 12 && now.getMonthValue() == 1;
        if (date.getYear() < now.getYear() && !december) {
          Files.deleteIfExists(file(info.id()));
        }
        exists |= info.method().equals("Automático") && date.getYear() == now.getYear()
            && date.getMonth() == now.getMonth();
      }
      ZonedDateTime due = now.toLocalDate().withDayOfMonth(1).atTime(3, 0).atZone(ZONE);
      if (!exists && !now.isBefore(due) && (job == null || !job.state().equals("RUNNING"))) {
        startBackup("Sistema", "Automático");
      }
    } catch (IOException error) {
      LoggerFactory.getLogger(BackupService.class).warn("Manutenção dos backups falhou", error);
    }
  }
}
