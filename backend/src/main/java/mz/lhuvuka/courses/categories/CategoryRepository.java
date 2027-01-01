package mz.lhuvuka.courses.categories;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import mz.lhuvuka.common.AccentSql;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, Long> {
  List<Category> findAllByOrderByIdAsc();

  @Query("select count(e) > 0 from Category e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByNameIgnoreCase(
      @Param("name") String name);

  @Query("select count(e) > 0 from Category e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByNameIgnoreCaseAndIdNot(
      @Param("name") String name, @Param("id") Long id);
}
