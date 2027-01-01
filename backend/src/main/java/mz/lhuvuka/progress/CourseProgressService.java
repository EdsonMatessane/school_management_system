package mz.lhuvuka.progress;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.assessments.AssessmentGrade;
import mz.lhuvuka.assessments.AssessmentGradeRepository;
import mz.lhuvuka.assessments.AssessmentSheet;
import mz.lhuvuka.assessments.AssessmentSheetRepository;
import mz.lhuvuka.assessments.GradeModels;
import mz.lhuvuka.certificates.Certificate;
import mz.lhuvuka.certificates.CertificateRepository;
import mz.lhuvuka.pautas.PautaEntry;
import mz.lhuvuka.pautas.PautaEntryRepository;
import mz.lhuvuka.progress.CourseProgressDtos.CourseProgress;
import mz.lhuvuka.progress.CourseProgressDtos.Step;
import mz.lhuvuka.students.StudentEnrollment;
import mz.lhuvuka.students.StudentEnrollmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Progresso do estudante em cada curso: cada teste/exame do modelo de notas conta para o
 * progresso; com o último feito fica «Partially Finished» e, ao gerar o certificado ou a
 * declaração do curso, passa a «Concluído».
 */
@Service
@RequiredArgsConstructor
public class CourseProgressService {
  public static final String NOT_STARTED = "NOT_STARTED";
  public static final String IN_PROGRESS = "IN_PROGRESS";
  public static final String PARTIALLY_FINISHED = "PARTIALLY_FINISHED";
  public static final String COMPLETED = "COMPLETED";

  /** Parte do progresso que vem dos testes/exames; o resto só chega com o certificado. */
  private static final int ASSESSMENT_SHARE = 90;

  private final StudentEnrollmentRepository enrollments;
  private final AssessmentGradeRepository grades;
  private final AssessmentSheetRepository sheets;
  private final CertificateRepository certificates;
  private final PautaEntryRepository pautaEntries;

  @Transactional(readOnly = true)
  public List<CourseProgress> forStudent(Long studentId) {
    Map<Long, StudentEnrollment> byCourse = new LinkedHashMap<>();
    for (StudentEnrollment item
        : enrollments.findAllByStudentIdOrderByCreatedAtDescIdDesc(studentId)) {
      if (item.getCourse() != null) {
        byCourse.putIfAbsent(item.getCourse().getId(), item);
      }
    }
    List<AssessmentGrade> studentGrades =
        grades.findAllByStudentIdOrderBySheetAcademicYearDescIdAsc(studentId);
    Map<Long, Certificate> certified = certifiedCourses(studentId);
    List<CourseProgress> result = new ArrayList<>();
    byCourse.forEach((courseId, enrollment) ->
        result.add(progressOf(courseId, enrollment, studentGrades, certified.get(courseId))));
    return result;
  }

  private CourseProgress progressOf(
      Long courseId, StudentEnrollment enrollment, List<AssessmentGrade> studentGrades,
      Certificate certificate) {
    List<AssessmentGrade> own = studentGrades.stream()
        .filter(item -> item.getSheet().getCourse().getId().equals(courseId)).toList();
    AssessmentSheet sheet = own.isEmpty()
        ? sheets.findFirstByCourseIdOrderByAcademicYearDescIdDesc(courseId).orElse(null)
        : own.get(0).getSheet();
    List<Step> steps = new ArrayList<>();
    if (sheet != null) {
      Map<String, AssessmentGrade> byComponent = new LinkedHashMap<>();
      own.stream()
          .filter(item -> item.getSheet().getId().equals(sheet.getId()))
          .forEach(item -> byComponent.put(item.getComponent(), item));
      for (GradeModels.Column column : GradeModels.of(sheet).inputs()) {
        AssessmentGrade entry = byComponent.get(column.code());
        boolean absent = entry != null && entry.isAbsent();
        boolean done = entry != null && !absent && entry.getGrade() != null;
        steps.add(new Step(
            column.code(), column.group(), column.label(), done,
            done ? entry.getGrade() : null, absent));
      }
    }
    int graded = (int) steps.stream().filter(Step::done).count();
    boolean completed = certificate != null;
    boolean lastDone = !steps.isEmpty() && steps.get(steps.size() - 1).done();
    String status = completed ? COMPLETED
        : lastDone || (!steps.isEmpty() && graded == steps.size()) ? PARTIALLY_FINISHED
        : graded > 0 ? IN_PROGRESS : NOT_STARTED;
    int percent = completed ? 100
        : steps.isEmpty() ? 0 : Math.round(graded * (float) ASSESSMENT_SHARE / steps.size());
    LocalDate date = enrollment.getEnrollmentDate() != null ? enrollment.getEnrollmentDate()
        : enrollment.getCreatedAt() == null ? null
        : enrollment.getCreatedAt().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
    return new CourseProgress(
        courseId, enrollment.getCourseName(), enrollment.getCategoryName(),
        enrollment.getLevelName(), enrollment.getModalityName(), date, status, label(status),
        percent, graded, steps.size(),
        completed ? certificate.getCertificateNumber() : null,
        completed ? certificate.getCreatedAt() : null, steps);
  }

  /** Certificado ou declaração mais recente do estudante em cada curso. */
  private Map<Long, Certificate> certifiedCourses(Long studentId) {
    List<Certificate> items = certificates.findAllByStudentIdOrderByIdDesc(studentId);
    Map<Long, PautaEntry> entries = new LinkedHashMap<>();
    pautaEntries.findAllById(items.stream().map(Certificate::getPautaEntryId)
            .filter(java.util.Objects::nonNull).toList())
        .forEach(entry -> entries.put(entry.getId(), entry));
    Map<Long, Certificate> result = new LinkedHashMap<>();
    for (Certificate item : items) {
      PautaEntry entry = entries.get(item.getPautaEntryId());
      if (entry != null && entry.getCourse() != null) {
        result.putIfAbsent(entry.getCourse().getId(), item);
      }
    }
    return result;
  }

  private static String label(String status) {
    return switch (status) {
      case COMPLETED -> "Concluído";
      case PARTIALLY_FINISHED -> "Partially Finished";
      case IN_PROGRESS -> "Em progresso";
      default -> "Não iniciado";
    };
  }
}
