package mz.lhuvuka.courses.monthlyfees;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import mz.lhuvuka.common.AccentSql;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MonthlyFeeRepository extends JpaRepository<MonthlyFee, Long> {
  List<MonthlyFee> findAllByOrderByIdAsc();

  @Query("select count(e) > 0 from MonthlyFee e where function('translate', upper(e.type), " + AccentSql.PAIR + ") = function('translate', upper(:type), " + AccentSql.PAIR + ")")
  boolean existsByTypeIgnoreCase(
      @Param("type") String type);

  @Query("select count(e) > 0 from MonthlyFee e where function('translate', upper(e.type), " + AccentSql.PAIR + ") = function('translate', upper(:type), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByTypeIgnoreCaseAndIdNot(
      @Param("type") String type, @Param("id") Long id);
}
