package mz.lhuvuka.settings;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import mz.lhuvuka.common.AccentSql;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HolidayRepository extends JpaRepository<Holiday, Long> {
  List<Holiday> findAllByOrderByDateAscNameAsc();
  @Query("select count(e) > 0 from Holiday e where e.date = :date"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByDateAndNameIgnoreCase(
      @Param("date") LocalDate date, @Param("name") String name);
  @Query("select count(e) > 0 from Holiday e where e.date = :date"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByDateAndNameIgnoreCaseAndIdNot(
      @Param("date") LocalDate date, @Param("name") String name, @Param("id") Long id);
}
