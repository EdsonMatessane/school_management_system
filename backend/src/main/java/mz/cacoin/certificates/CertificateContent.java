package mz.cacoin.certificates;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * Informação do certificado. O curso, o período, a duração e o director vêm sempre do sistema
 * (pauta, inscrição) e já não são editáveis; só a data de emissão e os dizeres da página 2 são.
 */
public record CertificateContent(
    String courseName,
    String period,
    Integer durationMonths,
    String trainerName,
    String directorName,
    String issueDate,
    List<String> statements,
    String levelName,
    Map<String, BigDecimal> examScores,
    String language) {

  /** Sem língua indicada (certificados antigos incluídos), o documento é em português. */
  public CertificateContent(
      String courseName, String period, Integer durationMonths, String trainerName,
      String directorName, String issueDate, List<String> statements, String levelName,
      Map<String, BigDecimal> examScores) {
    this(courseName, period, durationMonths, trainerName, directorName, issueDate, statements,
        levelName, examScores, "pt");
  }

  public CertificateContent(
      String courseName, String period, Integer durationMonths, String trainerName,
      String directorName, String issueDate, List<String> statements, String levelName) {
    this(courseName, period, durationMonths, trainerName, directorName, issueDate, statements,
        levelName, Map.of());
  }

  public CertificateContent(
      String courseName, String period, Integer durationMonths, String trainerName,
      String directorName, String issueDate, List<String> statements) {
    this(courseName, period, durationMonths, trainerName, directorName, issueDate, statements, "");
  }

  public CertificateContent normalized() {
    return new CertificateContent(
        clean(courseName), clean(period), durationMonths, clean(trainerName), clean(directorName),
        clean(issueDate),
        statements == null ? List.of() : statements.stream()
            .map(CertificateContent::clean).filter(item -> !item.isEmpty()).toList(),
        clean(levelName),
        examScores == null ? Map.of() : examScores,
        "en".equalsIgnoreCase(clean(language)) ? "en" : "pt");
  }

  private static String clean(String value) {
    return value == null ? "" : value.trim();
  }
}
