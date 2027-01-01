package mz.lhuvuka.students;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.audit.AuditContext;
import mz.lhuvuka.audit.AuditRecorder;
import mz.lhuvuka.audit.AuditService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class StudentApplicationService {
  private final StudentApplicationRepository applications;
  private final StudentService students;
  private final ObjectMapper json;
  private final AuditRecorder auditRecorder;
  private final AuditService audit;
  private final JdbcTemplate jdbc;

  @Transactional(readOnly = true)
  public List<StudentApplicationResponse> list() {
    return applications.findAllByOrderByCreatedAtDesc().stream().map(this::toResponse).toList();
  }

  @Transactional
  public StudentApplicationResponse create(StudentApplicationRequest request) {
    StudentApplication application = new StudentApplication();
    application.setCreatedAt(Instant.now());
    AuditContext.Actor actor = AuditContext.current();
    if (actor != null) {
      application.setCreatedById(actor.accountId());
      application.setCreatedBy(actor.code());
    }
    return save(application, request);
  }

  /** Qualquer edição devolve a inscrição a «Pendente», mesmo que estivesse rejeitada. */
  @Transactional
  public StudentApplicationResponse update(Long id, StudentApplicationRequest request) {
    return save(find(id), request);
  }

  @Transactional
  public StudentEnrollmentResponse approve(Long id) {
    StudentApplication application = find(id);
    requireOtherUser(application, "aprovar");
    StudentApplicationRequest request = requestOf(application);
    // Só agora se criam o estudante, o código, a inscrição no curso e as cobranças.
    StudentEnrollmentResponse result = students.enroll(request.student());
    if (!request.extraCourseIds().isEmpty()) {
      students.addCourses(result.studentId(), new StudentCoursesRequest(request.extraCourseIds()));
    }
    recordApproval(application, result.studentId());
    applications.delete(application);
    return result;
  }

  @Transactional
  public StudentApplicationResponse reject(Long id, StudentRejectionRequest rejection) {
    StudentApplication application = find(id);
    requireOtherUser(application, "rejeitar");
    if (!StudentApplication.PENDING.equals(application.getStatus())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta inscrição já não está pendente");
    }
    String reason = rejection == null || rejection.reason() == null ? "" : rejection.reason().trim();
    if (reason.isEmpty()) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indique o motivo da rejeição");
    }
    AuditContext.Actor actor = AuditContext.current();
    application.setStatus(StudentApplication.REJECTED);
    application.setRejectionReason(reason);
    application.setRejectedBy(actor == null ? null : actor.code());
    return toResponse(applications.save(application));
  }

  @Transactional
  public void delete(Long id) {
    applications.delete(find(id));
  }

  /** Na auditoria do estudante e das suas inscrições: quem criou e quem aprovou. */
  private void recordApproval(StudentApplication application, Long studentId) {
    AuditContext.Actor approver = AuditContext.current();
    if (approver == null) return;
    auditRecorder.approval("Student", studentId,
        application.getCreatedById(), application.getCreatedAt(), approver);
    jdbc.queryForList("SELECT id FROM student_enrollments WHERE student_id = ?",
            Long.class, studentId)
        .forEach(enrollmentId -> auditRecorder.approval("StudentEnrollment", enrollmentId,
            application.getCreatedById(), application.getCreatedAt(), approver));
  }

  private StudentApplicationResponse save(
      StudentApplication application, StudentApplicationRequest request) {
    if (request == null || request.student() == null) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dados de inscrição inválidos");
    }
    StudentApplicationRequest clean = new StudentApplicationRequest(request.student(),
        request.extraCourseIds() == null ? List.of() : request.extraCourseIds().stream()
            .filter(courseId -> courseId != null
                && !courseId.equals(request.student().courseId()))
            .distinct()
            .toList());
    StudentManagementResponse preview =
        students.preview(clean.student(), clean.extraCourseIds(), application.getCreatedAt());
    requireUniqueAmongApplications(preview, application.getId());

    application.setStatus(StudentApplication.PENDING);
    application.setRejectionReason(null);
    application.setRejectedBy(null);
    if (application.getId() != null) {
      auditRecorder.clearAuthorization("StudentApplication", application.getId());
    }
    application.setBiNumber(preview.biNumber());
    application.setNuit(preview.nuit());
    application.setRequestData(write(clean));
    application.setPreviewData(write(preview));
    return toResponse(applications.save(application));
  }

  private void requireUniqueAmongApplications(StudentManagementResponse preview, Long id) {
    String bi = preview.biNumber() == null ? null : preview.biNumber().toUpperCase(Locale.ROOT);
    if (bi != null && (id == null
        ? applications.existsByBiNumberIgnoreCase(bi)
        : applications.existsByBiNumberIgnoreCaseAndIdNot(bi, id))) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Já existe uma inscrição por aprovar com este número de BI");
    }
    if (preview.nuit() != null && (id == null
        ? applications.existsByNuit(preview.nuit())
        : applications.existsByNuitAndIdNot(preview.nuit(), id))) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Já existe uma inscrição por aprovar com este NUIT");
    }
  }

  private StudentApplication find(Long id) {
    return applications.lockById(id)
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "A inscrição não foi encontrada (pode já ter sido aprovada)"));
  }

  private boolean canDecide(StudentApplication application) {
    AuditContext.Actor actor = AuditContext.current();
    return actor == null || !Objects.equals(actor.accountId(), application.getCreatedById());
  }

  private void requireOtherUser(StudentApplication application, String action) {
    if (!canDecide(application)) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN,
          "Não pode " + action + " uma inscrição feita por si. Deve ser outro utilizador.");
    }
  }

  private StudentApplicationResponse toResponse(StudentApplication application) {
    return new StudentApplicationResponse(
        application.getId(),
        application.getStatus(),
        application.getRejectionReason(),
        application.getRejectedBy(),
        audit.nameOfCode(application.getRejectedBy()),
        application.getCreatedBy(),
        canDecide(application),
        requestOf(application).extraCourseIds(),
        read(application.getPreviewData(), StudentManagementResponse.class));
  }

  private StudentApplicationRequest requestOf(StudentApplication application) {
    return read(application.getRequestData(), StudentApplicationRequest.class);
  }

  private String write(Object value) {
    try {
      return json.writeValueAsString(value);
    } catch (JsonProcessingException error) {
      throw new IllegalStateException("Não foi possível guardar a inscrição", error);
    }
  }

  private <T> T read(String value, Class<T> type) {
    try {
      return json.readValue(value, type);
    } catch (JsonProcessingException error) {
      throw new IllegalStateException("Não foi possível ler a inscrição", error);
    }
  }
}
