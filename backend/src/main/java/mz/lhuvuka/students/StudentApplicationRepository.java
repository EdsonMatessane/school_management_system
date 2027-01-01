package mz.lhuvuka.students;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StudentApplicationRepository extends JpaRepository<StudentApplication, Long> {
  List<StudentApplication> findAllByOrderByCreatedAtDesc();

  /** Impede que dois utilizadores decidam a mesma inscrição ao mesmo tempo. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from StudentApplication a where a.id = :id")
  Optional<StudentApplication> lockById(@Param("id") Long id);

  boolean existsByBiNumberIgnoreCase(String biNumber);

  boolean existsByBiNumberIgnoreCaseAndIdNot(String biNumber, Long id);

  boolean existsByNuit(String nuit);

  boolean existsByNuitAndIdNot(String nuit, Long id);
}
