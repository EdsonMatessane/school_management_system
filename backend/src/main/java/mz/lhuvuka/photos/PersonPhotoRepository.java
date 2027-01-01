package mz.lhuvuka.photos;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PersonPhotoRepository extends JpaRepository<PersonPhoto, Long> {
  java.util.List<PersonPhoto> findByStaffIdIn(java.util.Collection<Long> staffIds);

  Optional<PersonPhoto> findByStudentId(Long studentId);

  Optional<PersonPhoto> findByStaffId(Long staffId);

  List<PersonPhoto> findByStudentIdIn(Collection<Long> studentIds);

  void deleteByStudentId(Long studentId);

  void deleteByStaffId(Long staffId);
}
