package mz.lhuvuka.students;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface StudentEnrollmentRepository extends JpaRepository<StudentEnrollment, Long> {
  java.util.List<StudentEnrollment> findAllByOrderByCreatedAtDescIdDesc();

  Optional<StudentEnrollment> findFirstByStudentIdOrderByCreatedAtDescIdDesc(Long studentId);

  java.util.List<StudentEnrollment> findAllByStudentIdOrderByCreatedAtDescIdDesc(Long studentId);

  boolean existsByStudentIdAndCourseId(Long studentId, Long courseId);

  void deleteAllByStudentId(Long studentId);

  boolean existsByCourseId(Long courseId);
}
