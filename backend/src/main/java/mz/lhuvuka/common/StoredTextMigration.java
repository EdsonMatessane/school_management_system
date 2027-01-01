package mz.lhuvuka.common;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.config.MozambiqueLocations;
import mz.lhuvuka.folder.Folder;
import mz.lhuvuka.folder.FolderRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Corre uma única vez por base de dados: os textos gravados em MAIÚSCULAS por versões anteriores
 * passam à grafia normal. Depois disso o texto fica sempre como o utilizador o escreveu.
 */
@Component
@RequiredArgsConstructor
public class StoredTextMigration implements ApplicationRunner {
  private static final String MIGRATION = "original-case-v1";
  private static final Locale PT = Locale.forLanguageTag("pt-MZ");
  // Numeração romana e códigos com algarismos (A1, B2, HSK1) continuam em maiúsculas.
  private static final Pattern KEEP =
      Pattern.compile("\\b(I{1,3}|IV|VI{0,3}|IX|X|\\p{L}*\\d[\\p{L}\\d]*)\\b");
  private static final Map<String, List<String>> COLUMNS = Map.ofEntries(
      Map.entry("courses", List.of("name")),
      Map.entry("course_levels", List.of("name", "description")),
      Map.entry("course_categories", List.of("name", "description")),
      Map.entry("course_modalities", List.of("name", "description")),
      Map.entry("course_monthly_fees", List.of("fee_type", "description")),
      Map.entry("course_enrollment_fees", List.of("fee_type", "description")),
      Map.entry("course_manual_fees", List.of("fee_type", "description")),
      Map.entry("school_holidays", List.of("name", "description")),
      Map.entry("course_modules", List.of("name")),
      Map.entry("course_disciplines", List.of("name")),
      Map.entry("student_exams", List.of("name")),
      Map.entry("student_tests", List.of("name")),
      Map.entry("tasks", List.of("category")));

  private final FolderRepository folders;
  private final JdbcTemplate jdbc;
  private final AccentSync accentSync;
  private final TransactionTemplate transactionTemplate;

  @Value("${cacoin.storage.folder-root:./data/cacoin-folders}")
  private Path storageRoot;

  @Override
  public void run(ApplicationArguments arguments) {
    jdbc.execute("CREATE TABLE IF NOT EXISTS data_migrations (id VARCHAR(60) PRIMARY KEY)");
    Integer done = jdbc.queryForObject(
        "SELECT COUNT(*) FROM data_migrations WHERE id = ?", Integer.class, MIGRATION);
    if (done != null && done > 0) return;
    transactionTemplate.executeWithoutResult(status -> {
      COLUMNS.forEach((table, columns) -> columns.forEach(column -> convert(table, column)));
      convertLocations();
      normalizeFolders();
      accentSync.sync();
      jdbc.update("INSERT INTO data_migrations (id) VALUES (?)", MIGRATION);
    });
  }

  private void convert(String table, String column) {
    jdbc.queryForList("SELECT DISTINCT " + column + " FROM " + table
        + " WHERE " + column + " IS NOT NULL", String.class)
        .forEach(value -> {
          String converted = sentenceCase(value);
          if (!converted.equals(value)) {
            jdbc.update("UPDATE " + table + " SET " + column + " = ? WHERE " + column + " = ?",
                converted, value);
          }
        });
  }

  private void convertLocations() {
    Map<String, String> names = MozambiqueLocations.getAll().stream()
        .flatMap(province -> java.util.stream.Stream.concat(
            java.util.stream.Stream.of(province.name()),
            province.districts().stream().map(MozambiqueLocations.DistrictData::name)))
        .distinct()
        .collect(Collectors.toMap(name -> name.toUpperCase(PT), name -> name, (first, next) -> first));
    for (String column : List.of(
        "birth_province", "birth_district", "address_province", "address_district")) {
      names.forEach((upper, name) -> jdbc.update(
          "UPDATE students SET " + column + " = ? WHERE " + column + " = ?", name, upper));
    }
  }

  /** «BÁSICO» → «Básico»; textos que já têm minúsculas não mudam. */
  private static String sentenceCase(String value) {
    if (value == null || value.isEmpty() || !value.equals(value.toUpperCase(PT))) return value;
    String lower = value.toLowerCase(PT);
    StringBuilder result = new StringBuilder(lower.substring(0, 1).toUpperCase(PT))
        .append(lower.substring(1));
    KEEP.matcher(value).results()
        .forEach(match -> result.replace(match.start(), match.end(), match.group()));
    return result.toString();
  }

  private void normalizeFolders() {
    List<Folder> storedFolders = folders.findAllByOrderByNameAsc();
    Map<Long, Folder> byId = new HashMap<>();
    Map<Long, String> normalizedNames = new HashMap<>();
    Map<Long, Long> parentIds = new HashMap<>();
    Set<String> siblingNames = new HashSet<>();

    for (Folder folder : storedFolders) {
      byId.put(folder.getId(), folder);
      normalizedNames.put(folder.getId(), sentenceCase(folder.getName()));
      Long parentId = folder.getParent() == null ? null : folder.getParent().getId();
      parentIds.put(folder.getId(), parentId);
      String siblingKey = parentId + "\u0000" + normalizedNames.get(folder.getId());
      if (!siblingNames.add(siblingKey)) {
        throw new IllegalStateException(
            "A normalização encontrou pastas duplicadas no mesmo nível: "
                + normalizedNames.get(folder.getId()));
      }
    }

    List<Folder> ordered = storedFolders.stream()
        .sorted(Comparator.comparingInt(folder -> depth(folder, byId)))
        .toList();
    List<PathMove> movedPaths = new ArrayList<>();
    try {
      for (Folder folder : ordered) {
        String originalName = folder.getName();
        String normalizedName = normalizedNames.get(folder.getId());
        if (originalName.equals(normalizedName)) {
          continue;
        }

        Path parentPath = folderParentPath(folder, byId, normalizedNames, parentIds);
        Path source = parentPath.resolve(folder.getId() + "-" + originalName).normalize();
        Path destination = parentPath.resolve(folder.getId() + "-" + normalizedName).normalize();
        if (Files.exists(source)) {
          if (Files.exists(destination) && !Files.isSameFile(source, destination)) {
            throw new IllegalStateException(
                "Não foi possível normalizar a pasta porque o destino já existe: " + destination);
          }
          Files.move(source, destination);
          movedPaths.add(new PathMove(source, destination));
        }
        folder.setName(normalizedName);
      }
      folders.saveAll(storedFolders);
    } catch (IOException | RuntimeException exception) {
      rollbackMoves(movedPaths, exception);
      if (exception instanceof IllegalStateException stateException) {
        throw stateException;
      }
      throw new IllegalStateException("Não foi possível normalizar os nomes das pastas.", exception);
    }
  }

  private Path folderParentPath(
      Folder folder,
      Map<Long, Folder> byId,
      Map<Long, String> normalizedNames,
      Map<Long, Long> parentIds) {
    Long parentId = parentIds.get(folder.getId());
    if (parentId == null) {
      return storageRoot;
    }
    Folder parent = byId.get(parentId);
    return folderParentPath(parent, byId, normalizedNames, parentIds)
        .resolve(parent.getId() + "-" + normalizedNames.get(parent.getId()))
        .normalize();
  }

  private int depth(Folder folder, Map<Long, Folder> byId) {
    int depth = 0;
    Folder parent = folder.getParent();
    while (parent != null) {
      depth++;
      parent = byId.get(parent.getId()).getParent();
    }
    return depth;
  }

  private void rollbackMoves(List<PathMove> movedPaths, Exception originalFailure) {
    for (int index = movedPaths.size() - 1; index >= 0; index--) {
      PathMove move = movedPaths.get(index);
      try {
        Files.move(move.destination(), move.source());
      } catch (IOException rollbackFailure) {
        originalFailure.addSuppressed(rollbackFailure);
      }
    }
  }

  private record PathMove(Path source, Path destination) {}
}
