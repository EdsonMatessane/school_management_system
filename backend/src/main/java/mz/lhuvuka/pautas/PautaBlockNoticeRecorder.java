package mz.lhuvuka.pautas;

import lombok.RequiredArgsConstructor;
import mz.lhuvuka.students.StudentRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
public class PautaBlockNoticeRecorder {
  private final PautaBlockNoticeRepository notices;
  private final StudentRepository students;

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void record(Long studentId, String message) {
    boolean repeated = notices.findFirstByStudentIdOrderByIdDesc(studentId)
        .map(last -> message.equals(last.getMessage()))
        .orElse(false);
    if (repeated) {
      return;
    }
    PautaBlockNotice notice = new PautaBlockNotice();
    notice.setStudent(students.getReferenceById(studentId));
    notice.setMessage(message);
    notices.save(notice);
  }
}
