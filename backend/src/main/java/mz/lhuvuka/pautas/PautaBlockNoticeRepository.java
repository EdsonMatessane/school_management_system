package mz.lhuvuka.pautas;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PautaBlockNoticeRepository extends JpaRepository<PautaBlockNotice, Long> {
  List<PautaBlockNotice> findAllByStudentIdOrderByIdDesc(Long studentId);

  Optional<PautaBlockNotice> findFirstByStudentIdOrderByIdDesc(Long studentId);
}
