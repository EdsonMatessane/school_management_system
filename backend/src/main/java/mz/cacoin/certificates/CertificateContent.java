package mz.cacoin.certificates;

import java.util.List;

/** Informação editável do certificado (a nota e o nome do estudante vêm sempre da pauta e do estudante). */
public record CertificateContent(
    String courseName,
    String period,
    String trainerName,
    String directorName,
    String issueDate,
    List<String> statements) {

  public CertificateContent normalized() {
    return new CertificateContent(
        clean(courseName), clean(period), clean(trainerName), clean(directorName), clean(issueDate),
        statements == null ? List.of() : statements.stream()
            .map(CertificateContent::clean).filter(item -> !item.isEmpty()).toList());
  }

  private static String clean(String value) {
    return value == null ? "" : value.trim();
  }
}
