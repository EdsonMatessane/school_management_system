package mz.lhuvuka.certificates;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CertificateRepository extends JpaRepository<Certificate, Long> {
  List<Certificate> findAllByOrderByIdDesc();

  List<Certificate> findAllBySharedToIdOrderBySharedAtDescIdDesc(Long sharedToId);

  List<Certificate> findAllBySharedByAccountIdAndReceivedAtIsNotNullOrderByReceivedAtDesc(
      Long sharedByAccountId);

  boolean existsByPautaEntryIdAndModelCode(Long pautaEntryId, String modelCode);

  /** Posição do certificado entre os certificados (não declarações) gerados desde `start`. */
  long countByModelCodeNotInAndCreatedAtGreaterThanEqualAndIdLessThanEqual(
      Collection<String> modelCodes, Instant start, Long id);

  /** Posição da declaração entre as declarações geradas desde `start` (ela incluída). */
  long countByModelCodeInAndCreatedAtGreaterThanEqualAndIdLessThanEqual(
      Collection<String> modelCodes, Instant start, Long id);

  /** Posição do diploma entre todos os diplomas (ele incluído). */
  long countByModelCodeAndIdLessThanEqual(String modelCode, Long id);

  Optional<Certificate> findFirstByCertificateNumberIgnoreCase(String certificateNumber);

  Optional<Certificate> findFirstByStudentIdOrderByIdDesc(Long studentId);

  List<Certificate> findAllByStudentIdOrderByIdDesc(Long studentId);

  /** Certificados e declarações já impressos de um estudante (portal do estudante). */
  List<Certificate> findAllByStudentIdAndPrintedAtIsNotNullOrderByPrintedAtDesc(Long studentId);
}
