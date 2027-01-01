package mz.lhuvuka.cards;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.lookup.LookupService;
import mz.lhuvuka.staff.StaffResponse;
import mz.lhuvuka.staff.StaffService;
import mz.lhuvuka.students.Student;
import mz.lhuvuka.students.StudentEnrollment;
import mz.lhuvuka.students.StudentEnrollmentRepository;
import mz.lhuvuka.students.StudentRepository;
import mz.lhuvuka.common.StudentCodes;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Dados mínimos mostrados na página pública aberta pelo QR dos cartões. */
@Service
@RequiredArgsConstructor
public class CardPublicService {
  private static final List<String> STAFF_TYPES = List.of("teachers", "hr", "other", "secretary");

  public record StudentCard(
      String code,
      String name,
      String courseName,
      String categoryName,
      String levelName,
      String modalityName,
      Integer durationMonths,
      LocalDate enrollmentDate) {}

  public record StaffCard(String code, String name, String positionName, String phone) {}

  private final LookupService lookup;
  private final StudentRepository students;
  private final StudentEnrollmentRepository enrollments;
  private final StaffService staff;

  @Transactional(readOnly = true)
  public StudentCard student(String code) {
    Student student = students.findById(lookup.studentId(code))
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "O estudante não foi encontrado"));
    StudentEnrollment enrollment = enrollments
        .findFirstByStudentIdOrderByCreatedAtDescIdDesc(student.getId()).orElse(null);
    return new StudentCard(
        StudentCodes.of(student),
        fullName(student.getFirstName(), student.getSurname()),
        enrollment == null ? null : enrollment.getCourseName(),
        enrollment == null ? null : enrollment.getCategoryName(),
        enrollment == null ? null : enrollment.getLevelName(),
        enrollment == null ? null : enrollment.getModalityName(),
        enrollment == null ? null : enrollment.getDurationMonths(),
        enrollment == null ? null : enrollment.getEnrollmentDate());
  }

  @Transactional(readOnly = true)
  public StaffCard staff(String code) {
    String wanted = code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    for (String type : STAFF_TYPES) {
      for (StaffResponse member : staff.list(type)) {
        if (member.staffCode() != null && member.staffCode().equalsIgnoreCase(wanted)) {
          return new StaffCard(
              member.staffCode(),
              fullName(member.firstName(), member.surname()),
              member.positionName(),
              member.phone());
        }
      }
    }
    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "O funcionário não foi encontrado");
  }

  private static String fullName(String first, String surname) {
    return Stream.of(first, surname)
        .filter(value -> value != null && !value.isBlank())
        .collect(Collectors.joining(" "));
  }
}
