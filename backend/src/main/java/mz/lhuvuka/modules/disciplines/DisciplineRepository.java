package mz.lhuvuka.modules.disciplines;

import org.springframework.data.repository.query.Param;
import mz.lhuvuka.common.AccentSql;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DisciplineRepository extends JpaRepository<Discipline, Long> {
  @Query("""
      select d.id as id,
             c.id as courseId,
             c.name as courseName,
             d.disciplineNumber as disciplineNumber,
             d.name as name,
             d.active as active
      from Discipline d
      join d.course c
      order by c.id, d.disciplineNumber, d.id
      """)
  List<DisciplineSummaryProjection> findAllSummaries();

  boolean existsByCourseId(Long courseId);

  @Query("select count(e) > 0 from Discipline e where e.course.id = :courseId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByCourseIdAndNameIgnoreCase(
      @Param("courseId") Long courseId, @Param("name") String name);

  @Query("select count(e) > 0 from Discipline e where e.course.id = :courseId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByCourseIdAndNameIgnoreCaseAndIdNot(
      @Param("courseId") Long courseId, @Param("name") String name, @Param("id") Long id);

  List<Discipline> findAllByCourseIdOrderByDisciplineNumberAsc(Long courseId);
}
