package mz.lhuvuka.courses;

import mz.lhuvuka.common.AccentSql;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CourseRepository extends JpaRepository<Course, Long> {
  List<Course> findAllByOrderByIdAsc();

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select c from Course c where c.id = :id")
  Optional<Course> findByIdForUpdate(@Param("id") Long id);

  @Query("select count(e) > 0 from Course e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByNameIgnoreCase(
      @Param("name") String name);

  @Query("select count(e) > 0 from Course e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByNameIgnoreCaseAndIdNot(
      @Param("name") String name, @Param("id") Long id);

  @Query("select count(e) > 0 from Course e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.modality.id = :modalityId")
  boolean existsByNameIgnoreCaseAndModalityId(
      @Param("name") String name, @Param("modalityId") Long modalityId);

  @Query("select count(e) > 0 from Course e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.modality.id = :modalityId"
      + " and e.id <> :id")
  boolean existsByNameIgnoreCaseAndModalityIdAndIdNot(
      @Param("name") String name, @Param("modalityId") Long modalityId, @Param("id") Long id);

  boolean existsByCategoryId(Long categoryId);

  boolean existsByLevelId(Long levelId);

  boolean existsByModalityId(Long modalityId);

  boolean existsByMonthlyFeeId(Long monthlyFeeId);

  boolean existsByEnrollmentFeeId(Long enrollmentFeeId);

  boolean existsByManualFeeId(Long manualFeeId);
}
