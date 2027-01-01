package mz.lhuvuka.courses.levels;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import mz.lhuvuka.common.AccentSql;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LevelRepository extends JpaRepository<Level, Long> {
  List<Level> findAllByOrderByIdAsc();

  @Query("select e from Level e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  Optional<Level> findByNameIgnoreCase(
      @Param("name") String name);

  @Query("select count(e) > 0 from Level e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByNameIgnoreCase(
      @Param("name") String name);

  @Query("select count(e) > 0 from Level e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByNameIgnoreCaseAndIdNot(
      @Param("name") String name, @Param("id") Long id);
}
