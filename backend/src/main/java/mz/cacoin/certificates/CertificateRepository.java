package mz.cacoin.certificates;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CertificateRepository extends JpaRepository<Certificate, Long> {
  List<Certificate> findAllByOrderByIdDesc();

  List<Certificate> findAllBySharedToIdOrderBySharedAtDescIdDesc(Long sharedToId);

  List<Certificate> findAllBySharedByAccountIdAndReceivedAtIsNotNullOrderByReceivedAtDesc(
      Long sharedByAccountId);

  boolean existsByPautaEntryIdAndModelCode(Long pautaEntryId, String modelCode);
}
