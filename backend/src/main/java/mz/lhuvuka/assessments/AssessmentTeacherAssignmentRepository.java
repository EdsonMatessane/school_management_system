package mz.lhuvuka.assessments;

import java.util.List;
import mz.lhuvuka.staff.StaffCourseAssignment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssessmentTeacherAssignmentRepository
    extends JpaRepository<StaffCourseAssignment, Long> {
  @EntityGraph(attributePaths = {"staffMember"})
  List<StaffCourseAssignment> findAllByCourseIdAndActiveTrue(Long courseId);
}
