package mz.lhuvuka.students.exams;

import org.springframework.data.repository.query.Param;
import mz.lhuvuka.common.AccentSql;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface StudentExamRepository extends JpaRepository<StudentExam, Long> {
  @Query("""
      select t
      from StudentExam t
      join fetch t.course c
      join fetch c.category
      join fetch c.level
      join fetch c.modality
      left join fetch t.module
      left join fetch t.discipline
      order by t.id asc
      """)
  List<StudentExam> findAllDetailed();

  boolean existsByCourseId(Long courseId);

  boolean existsByModuleId(Long moduleId);

  boolean existsByDisciplineId(Long disciplineId);

  @Query("select count(e) > 0 from StudentExam e where e.module.id = :moduleId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByModuleIdAndNameIgnoreCase(
      @Param("moduleId") Long moduleId, @Param("name") String name);

  @Query("select count(e) > 0 from StudentExam e where e.module.id = :moduleId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByModuleIdAndNameIgnoreCaseAndIdNot(
      @Param("moduleId") Long moduleId, @Param("name") String name, @Param("id") Long id);

  @Query("select count(e) > 0 from StudentExam e where e.discipline.id = :disciplineId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByDisciplineIdAndNameIgnoreCase(
      @Param("disciplineId") Long disciplineId, @Param("name") String name);

  @Query("select count(e) > 0 from StudentExam e where e.discipline.id = :disciplineId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByDisciplineIdAndNameIgnoreCaseAndIdNot(
      @Param("disciplineId") Long disciplineId, @Param("name") String name, @Param("id") Long id);
}
