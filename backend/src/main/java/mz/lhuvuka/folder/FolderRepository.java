package mz.lhuvuka.folder;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import mz.lhuvuka.common.AccentSql;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FolderRepository extends JpaRepository<Folder, Long> {
  List<Folder> findAllByOrderByNameAsc();

  @Query("select count(e) > 0 from Folder e where e.parent is null"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByParentIsNullAndNameIgnoreCase(
      @Param("name") String name);

  @Query("select count(e) > 0 from Folder e where e.parent.id = :parentId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")")
  boolean existsByParentIdAndNameIgnoreCase(
      @Param("parentId") Long parentId, @Param("name") String name);

  @Query("select count(e) > 0 from Folder e where e.parent is null"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByParentIsNullAndNameIgnoreCaseAndIdNot(
      @Param("name") String name, @Param("id") Long id);

  @Query("select count(e) > 0 from Folder e where e.parent.id = :parentId"
      + " and function('translate', upper(e.name), " + AccentSql.PAIR + ") = function('translate', upper(:name), " + AccentSql.PAIR + ")"
      + " and e.id <> :id")
  boolean existsByParentIdAndNameIgnoreCaseAndIdNot(
      @Param("parentId") Long parentId, @Param("name") String name, @Param("id") Long id);
}
