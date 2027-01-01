package mz.lhuvuka.certificates;

import java.time.Instant;
import java.time.LocalDate;

public final class CertificateDtos {
  private CertificateDtos() {}

  public record Model(String code, String name) {}

  /** Pauta aprovada que ainda não tem certificado deste modelo. */
  public record Candidate(
      Long pautaId,
      Long studentId,
      String studentCode,
      String studentName,
      Long courseId,
      String courseName,
      String categoryName,
      String levelName,
      String modalityName,
      int academicYear,
      Integer finalAverage,
      LocalDate periodStart,
      LocalDate periodEnd,
      Integer durationMonths) {}

  /** Certificados e declarações usam a pauta; o Diploma de Honra usa o estudante e o curso. */
  public record CreateRequest(
      Long pautaId, String modelCode, CertificateContent content, Long studentId, Long courseId) {}

  public record UpdateRequest(CertificateContent content) {}

  public record ShareRequest(Long staffId) {}

  public record Response(
      Long id,
      String number,
      String modelCode,
      String modelName,
      Long studentId,
      String studentCode,
      String studentName,
      Integer finalAverage,
      CertificateContent content,
      String status,
      Instant createdAt,
      Long sharedToId,
      String sharedToCode,
      String sharedToName,
      Instant sharedAt,
      Instant receivedAt,
      Instant printedAt,
      Instant deliveredAt,
      String studentPhone,
      Long courseId,
      String courseName,
      String categoryName,
      String levelName,
      String modalityName) {}
}
