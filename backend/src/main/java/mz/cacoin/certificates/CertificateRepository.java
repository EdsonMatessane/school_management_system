package mz.cacoin.certificates;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CertificateRepository extends JpaRepository<Certificate, Long> {
  List<Certificate> findAllByOrderByIdDesc();

  List<Certificate> findAllBySharedToIdOrderBySharedAtDescIdDesc(Long sharedToId);

  List<Certificate> findAllBySharedByAccountIdAndReceivedAtIsNotNullOrderByReceivedAtDesc(
      Long sharedByAccountId);

  boolean existsByPautaEntryIdAndModelCode(Long pautaEntryId, String modelCode);

  /** Posição do certificado entre os gerados desde `start` (ele incluído): a sequência do ano. */
  long countByCreatedAtGreaterThanEqualAndIdLessThanEqual(Instant start, Long id);

  Optional<Certificate> findFirstByCertificateNumberIgnoreCase(String certificateNumber);

  Optional<Certificate> findFirstByStudentIdOrderByIdDesc(Long studentId);
}
