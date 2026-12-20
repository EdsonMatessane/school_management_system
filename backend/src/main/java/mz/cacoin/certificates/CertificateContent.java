package mz.cacoin.certificates;

import java.util.List;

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
    String levelName) {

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
        clean(levelName));
  }

  private static String clean(String value) {
    return value == null ? "" : value.trim();
  }
}
