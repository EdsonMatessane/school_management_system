package mz.lhuvuka.certificates;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.common.StudentCodes;
import mz.lhuvuka.lookup.LookupService;
import mz.lhuvuka.students.Student;
import mz.lhuvuka.students.StudentEnrollment;
import mz.lhuvuka.students.StudentEnrollmentRepository;
import mz.lhuvuka.students.StudentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Dados mostrados na página pública aberta pelo QR dos certificados e das declarações. */
@Service
@RequiredArgsConstructor
public class CertificateVerificationService {

  public record Verification(
      String kind,
      String certificateNumber,
      String studentCode,
      String studentName,
      String courseName,
      String categoryName,
      String levelName,
      String modalityName,
      Integer durationMonths,
      LocalDate startDate,
      LocalDate endDate,
      Integer classification) {}

  private final CertificateRepository certificates;
  private final StudentRepository students;
  private final StudentEnrollmentRepository enrollments;
  private final LookupService lookup;
  private final ObjectMapper mapper;

  @Transactional(readOnly = true)
  public Verification certificate(String number) {
    String wanted = number == null ? "" : number.trim();
    Certificate certificate = certificates.findFirstByCertificateNumberIgnoreCase(wanted)
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "O certificado não foi encontrado"));
    Student student = students.findById(certificate.getStudentId())
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "O estudante não foi encontrado"));
    CertificateContent content = readCourse(certificate);
    boolean diploma = CertificateService.HONOR_DIPLOMA.equals(certificate.getModelCode());
    return build(diploma ? "DIPLOMA" : "CERTIFICATE", certificate.getCertificateNumber(), student,
        content.courseName(), certificate.getFinalAverage());
  }

  @Transactional(readOnly = true)
  public Verification declaration(String code) {
    Student student = students.findById(lookup.studentId(code))
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "O estudante não foi encontrado"));
    // O diploma não tem média: usa-se o documento mais recente que a tenha.
    Integer average = certificates.findAllByStudentIdOrderByIdDesc(student.getId()).stream()
        .map(Certificate::getFinalAverage).filter(java.util.Objects::nonNull)
        .findFirst().orElse(null);
    return build("DECLARATION", null, student, null, average);
  }

  private Verification build(
      String kind, String number, Student student, String courseName, Integer classification) {
    StudentEnrollment enrollment = enrollments
        .findAllByStudentIdOrderByCreatedAtDescIdDesc(student.getId()).stream()
        .filter(item -> courseName == null || courseName.equalsIgnoreCase(item.getCourseName()))
        .findFirst()
        .or(() -> enrollments.findFirstByStudentIdOrderByCreatedAtDescIdDesc(student.getId()))
        .orElse(null);
    LocalDate start = enrollment == null ? null : enrollment.getEnrollmentDate();
    Integer months = enrollment == null ? null : enrollment.getDurationMonths();
    int span = months == null || months < 1 ? 1 : months;
    LocalDate end = start == null ? null : start.plusMonths(span - 1L);
    return new Verification(
        kind, number, StudentCodes.of(student),
        Stream.of(student.getFirstName(), student.getSurname())
            .filter(value -> value != null && !value.isBlank())
            .map(String::trim)
            .collect(Collectors.joining(" ")),
        enrollment == null ? courseName : enrollment.getCourseName(),
        enrollment == null ? null : enrollment.getCategoryName(),
        enrollment == null ? null : enrollment.getLevelName(),
        enrollment == null ? null : enrollment.getModalityName(),
        months, start, end, classification);
  }

  private CertificateContent readCourse(Certificate certificate) {
    try {
      return mapper.readValue(certificate.getContent(), CertificateContent.class).normalized();
    } catch (JsonProcessingException error) {
      return new CertificateContent("", "", null, "", "", "", List.of());
    }
  }
}
