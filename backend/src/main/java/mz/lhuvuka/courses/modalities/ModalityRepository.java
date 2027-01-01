package mz.lhuvuka.courses.modalities;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import mz.lhuvuka.common.AccentSql;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ModalityRepository extends JpaRepository<Modality, Long> {
  List<Modality> findAllByOrderByIdAsc();

  @Query("select count(e) > 0 from Modality e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByNameIgnoreCase(
      @Param("name") String name);

  @Query("select count(e) > 0 from Modality e where function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByNameIgnoreCaseAndIdNot(
      @Param("name") String name, @Param("id") Long id);
}
