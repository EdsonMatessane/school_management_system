package mz.cacoin.certificates;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.cacoin.audit.AuditContext;
import mz.cacoin.certificates.CertificateDtos.Candidate;
import mz.cacoin.certificates.CertificateDtos.CreateRequest;
import mz.cacoin.certificates.CertificateDtos.Model;
import mz.cacoin.certificates.CertificateDtos.Response;
import mz.cacoin.common.StaffCodes;
import mz.cacoin.common.StudentCodes;
import mz.cacoin.finance.FinancePosition;
import mz.cacoin.finance.FinancePositionRepository;
import mz.cacoin.pautas.PautaResponse;
import mz.cacoin.pautas.PautaService;
import mz.cacoin.settings.SystemDate;
import mz.cacoin.staff.StaffCourseAssignment;
import mz.cacoin.staff.StaffCourseAssignmentRepository;
import mz.cacoin.staff.StaffMember;
import mz.cacoin.staff.StaffRepository;
import mz.cacoin.students.Student;
import mz.cacoin.students.StudentEnrollment;
import mz.cacoin.students.StudentEnrollmentRepository;
import mz.cacoin.students.StudentRepository;
import mz.cacoin.tasks.TaskService;
import mz.cacoin.users.UserAccount;
import mz.cacoin.users.UserAccountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class CertificateService {
  public static final String ISSUED = "ISSUED";
  public static final String SHARED = "SHARED";
  public static final String RECEIVED = "RECEIVED";

  /** Modelos disponíveis; cada novo modelo entra aqui e no catálogo do frontend. */
  public static final String INFORMATICS_BASIC_ADVANCED = "INFORMATICS_BASIC_ADVANCED";

  private static final List<Model> MODELS = List.of(new Model(
      INFORMATICS_BASIC_ADVANCED, "Certificado de Informática de Nível Básico ao Avançado"));

  private static final ZoneId MAPUTO = ZoneId.of("Africa/Maputo");

  private final CertificateRepository certificates;
  private final PautaService pautas;
  private final StudentRepository students;
  private final StudentEnrollmentRepository enrollments;
  private final StaffRepository staff;
  private final StaffCourseAssignmentRepository assignments;
  private final FinancePositionRepository positions;
  private final UserAccountRepository accounts;
  private final ObjectMapper mapper;

  public List<Model> models() {
    return MODELS;
  }

  // ---------------------------------------------------------------- administrador

  /** Pautas aprovadas, com nota final positiva, que ainda não têm certificado deste modelo. */
  @Transactional(readOnly = true)
  public List<Candidate> candidates(String modelCode) {
    requireAdmin();
    String model = requireModel(modelCode);
    String director = defaultDirector();
    Map<Long, String> trainers = new HashMap<>();
    List<Candidate> result = new ArrayList<>();
    for (PautaResponse pauta : pautas.list(null, null, "APPROVED")) {
      Integer average = averageOf(pauta);
      if (average == null || !"APPROVED".equals(pauta.result())) continue;
      if (certificates.existsByPautaEntryIdAndModelCode(pauta.id(), model)) continue;
      LocalDate[] period = period(pauta.studentId(), pauta.courseId());
      String trainer = trainers.computeIfAbsent(pauta.courseId(), this::defaultTrainer);
      result.add(new Candidate(
          pauta.id(), pauta.studentId(), pauta.studentCode(), pauta.studentName(),
          pauta.courseId(), pauta.courseName(), pauta.categoryName(), pauta.levelName(),
          pauta.modalityName(), pauta.academicYear(), average, period[0], period[1],
          trainer, director));
    }
    return result;
  }

  @Transactional(readOnly = true)
  public List<Response> list() {
    requireAdmin();
    return responses(certificates.findAllByOrderByIdDesc());
  }

  @Transactional
  public Response create(CreateRequest request) {
    requireAdmin();
    if (request == null || request.pautaId() == null) {
      throw bad("Seleccione o estudante (pauta) do certificado");
    }
    String model = requireModel(request.modelCode());
    PautaResponse pauta = pautas.list(null, null, "APPROVED").stream()
        .filter(item -> request.pautaId().equals(item.id()))
        .findFirst()
        .orElseThrow(() -> bad("A pauta não está aprovada"));
    Integer average = averageOf(pauta);
    if (average == null || !"APPROVED".equals(pauta.result())) {
      throw bad("O estudante não tem média final positiva na pauta");
    }
    if (certificates.existsByPautaEntryIdAndModelCode(pauta.id(), model)) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Este estudante já tem certificado deste modelo");
    }
    CertificateContent content = validContent(request.content());
    Certificate certificate = new Certificate();
    certificate.setModelCode(model);
    certificate.setStudentId(pauta.studentId());
    certificate.setPautaEntryId(pauta.id());
    certificate.setFinalAverage(average);
    certificate.setContent(write(content));
    certificate.setCreatedByAccountId(currentAccountId());
    certificate = certificates.save(certificate);
    int year = SystemDate.today().getYear();
    certificate.setCertificateNumber(
        String.format(Locale.ROOT, "CAC-%d-%06d", year, certificate.getId()));
    return responses(List.of(certificates.save(certificate))).get(0);
  }

  /** Edita a informação do certificado enquanto ainda não foi reencaminhado ao RH. */
  @Transactional
  public Response update(Long id, CertificateDtos.UpdateRequest request) {
    requireAdmin();
    Certificate certificate = find(id);
    if (certificate.getSharedToId() != null) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "O certificado já foi reencaminhado e não pode ser editado");
    }
    certificate.setContent(write(validContent(request == null ? null : request.content())));
    return responses(List.of(certificates.save(certificate))).get(0);
  }

  /** Reencaminha (ou reencaminha de novo) o certificado a um funcionário de RH. */
  @Transactional
  public Response share(Long id, Long staffId) {
    requireAdmin();
    if (staffId == null) throw bad("Seleccione o funcionário de RH");
    StaffMember member = staff.findById(staffId)
        .filter(item -> "hr".equals(item.getStaffType()) && item.isActive())
        .orElseThrow(() -> bad("O funcionário seleccionado não é de RH"));
    Certificate certificate = find(id);
    certificate.setSharedToId(member.getId());
    certificate.setSharedByAccountId(currentAccountId());
    certificate.setSharedAt(Instant.now());
    certificate.setReceivedAt(null);
    return responses(List.of(certificates.save(certificate))).get(0);
  }

  // ------------------------------------------------------------------------- RH

  @Transactional(readOnly = true)
  public List<Response> shared() {
    Long self = requireHr();
    return responses(certificates.findAllBySharedToIdOrderBySharedAtDescIdDesc(self));
  }

  /** O RH marca o certificado como recebido; o administrador que o enviou é avisado. */
  @Transactional
  public Response markReceived(Long id) {
    Long self = requireHr();
    Certificate certificate = find(id);
    if (!self.equals(certificate.getSharedToId())) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Este certificado não foi compartilhado consigo");
    }
    if (certificate.getReceivedAt() == null) {
      certificate.setReceivedAt(Instant.now());
      certificate = certificates.save(certificate);
    }
    return responses(List.of(certificate)).get(0);
  }

  // ---------------------------------------------------------------- notificações

  /** Sino do topo: ao administrador, «recebido pelo RH»; ao RH, «novo certificado compartilhado». */
  @Transactional(readOnly = true)
  public List<TaskService.Notice> notices() {
    AuditContext.Actor actor = AuditContext.current();
    if (actor == null || actor.accountId() == null) return List.of();
    List<TaskService.Notice> notices = new ArrayList<>();
    if (UserAccount.ADMIN.equals(actor.kind())) {
      List<Certificate> received = certificates
          .findAllBySharedByAccountIdAndReceivedAtIsNotNullOrderByReceivedAtDesc(actor.accountId());
      Map<Long, String> names = studentNames(received);
      Map<Long, String> hrNames = staffNames(received);
      for (Certificate item : received) {
        notices.add(new TaskService.Notice(
            "certificate-received:" + item.getId() + ":" + item.getReceivedAt().getEpochSecond(),
            "CERTIFICATE", "Certificado recebido",
            hrNames.getOrDefault(item.getSharedToId(), "O RH") + " recebeu o certificado de "
                + names.getOrDefault(item.getStudentId(), "estudante")
                + " (" + item.getCertificateNumber() + ")",
            "paid", item.getReceivedAt().atZone(MAPUTO).toLocalDate()));
      }
    } else if (UserAccount.STAFF.equals(actor.kind())) {
      Long self = accounts.findById(actor.accountId()).map(UserAccount::getStaffId).orElse(null);
      if (self == null) return List.of();
      List<Certificate> pending = certificates
          .findAllBySharedToIdOrderBySharedAtDescIdDesc(self).stream()
          .filter(item -> item.getReceivedAt() == null && item.getSharedAt() != null)
          .toList();
      Map<Long, String> names = studentNames(pending);
      for (Certificate item : pending) {
        notices.add(new TaskService.Notice(
            "certificate-shared:" + item.getId() + ":" + item.getSharedAt().getEpochSecond(),
            "CERTIFICATE", "Certificado compartilhado",
            "Recebeu o certificado de " + names.getOrDefault(item.getStudentId(), "estudante")
                + " (" + item.getCertificateNumber() + ")",
            "pending", item.getSharedAt().atZone(MAPUTO).toLocalDate()));
      }
    }
    return notices;
  }

  // ------------------------------------------------------------------ auxiliares

  private Integer averageOf(PautaResponse pauta) {
    if (pauta.finalAverage() != null) return pauta.finalAverage();
    return pauta.finalValue() == null ? null : pauta.finalValue().setScale(0,
        java.math.RoundingMode.HALF_UP).intValue();
  }

  /** Início e fim previstos do curso do estudante, a partir da inscrição e da duração. */
  private LocalDate[] period(Long studentId, Long courseId) {
    return enrollments.findAllByStudentIdOrderByCreatedAtDescIdDesc(studentId).stream()
        .filter(item -> item.getCourse() != null && courseId.equals(item.getCourse().getId()))
        .filter(item -> item.getEnrollmentDate() != null)
        .findFirst()
        .map(this::periodOf)
        .orElse(new LocalDate[] {null, null});
  }

  private LocalDate[] periodOf(StudentEnrollment enrollment) {
    LocalDate start = enrollment.getEnrollmentDate();
    int months = enrollment.getDurationMonths() == null || enrollment.getDurationMonths() < 1
        ? 1 : enrollment.getDurationMonths();
    return new LocalDate[] {start, start.plusMonths(months - 1L)};
  }

  private String defaultTrainer(Long courseId) {
    return assignments.findAllByCourseIdAndActiveTrue(courseId).stream()
        .map(StaffCourseAssignment::getStaffMember)
        .filter(member -> member != null && member.isActive()
            && "teachers".equals(member.getStaffType()))
        .map(StaffCodes::fullName)
        .findFirst()
        .orElse("");
  }

  private String defaultDirector() {
    Set<Long> directorPositions = positions.findAllByOrderByIdAsc().stream()
        .filter(position -> StaffCodes.normalized(position.getName()).equals("director geral"))
        .map(FinancePosition::getId)
        .collect(Collectors.toSet());
    if (directorPositions.isEmpty()) return "";
    return staff.findAll().stream()
        .filter(member -> member.isActive() && directorPositions.contains(member.getPositionId()))
        .map(StaffCodes::fullName)
        .findFirst()
        .orElse("");
  }

  private CertificateContent validContent(CertificateContent raw) {
    CertificateContent content = raw == null ? null : raw.normalized();
    if (content == null || content.courseName().isEmpty() || content.period().isEmpty()) {
      throw bad("Indique o curso e o período do certificado");
    }
    if (content.issueDate().isEmpty()) {
      content = new CertificateContent(content.courseName(), content.period(),
          content.trainerName(), content.directorName(),
          SystemDate.today().toString(), content.statements());
    }
    return content;
  }

  private String requireModel(String code) {
    return MODELS.stream().map(Model::code).filter(item -> item.equals(code)).findFirst()
        .orElseThrow(() -> bad("O modelo de certificado não existe"));
  }

  private Certificate find(Long id) {
    return certificates.findById(id).orElseThrow(() -> new ResponseStatusException(
        HttpStatus.NOT_FOUND, "O certificado não foi encontrado"));
  }

  private List<Response> responses(List<Certificate> items) {
    Map<Long, Student> studentMap = students.findAllById(
        items.stream().map(Certificate::getStudentId).collect(Collectors.toSet())).stream()
        .collect(Collectors.toMap(Student::getId, student -> student));
    Map<Long, StaffMember> staffMap = staff.findAllById(
        items.stream().map(Certificate::getSharedToId).filter(java.util.Objects::nonNull)
            .collect(Collectors.toSet())).stream()
        .collect(Collectors.toMap(StaffMember::getId, member -> member));
    return items.stream().map(item -> {
      Student student = studentMap.get(item.getStudentId());
      StaffMember hr = item.getSharedToId() == null ? null : staffMap.get(item.getSharedToId());
      String status = item.getReceivedAt() != null ? RECEIVED
          : item.getSharedToId() != null ? SHARED : ISSUED;
      return new Response(
          item.getId(), item.getCertificateNumber(), item.getModelCode(),
          MODELS.stream().filter(model -> model.code().equals(item.getModelCode()))
              .map(Model::name).findFirst().orElse(item.getModelCode()),
          item.getStudentId(),
          student == null ? "" : StudentCodes.of(student),
          student == null ? "" : studentName(student),
          item.getFinalAverage(), read(item.getContent()), status, item.getCreatedAt(),
          item.getSharedToId(),
          hr == null ? null : StaffCodes.of(hr),
          hr == null ? null : StaffCodes.fullName(hr),
          item.getSharedAt(), item.getReceivedAt());
    }).toList();
  }

  private Map<Long, String> studentNames(List<Certificate> items) {
    return students.findAllById(
            items.stream().map(Certificate::getStudentId).collect(Collectors.toSet())).stream()
        .collect(Collectors.toMap(Student::getId, this::studentName));
  }

  private Map<Long, String> staffNames(List<Certificate> items) {
    return staff.findAllById(
            items.stream().map(Certificate::getSharedToId).filter(java.util.Objects::nonNull)
                .collect(Collectors.toSet())).stream()
        .collect(Collectors.toMap(StaffMember::getId, StaffCodes::fullName));
  }

  private String studentName(Student student) {
    return Stream.of(student.getFirstName(), student.getSurname())
        .filter(value -> value != null && !value.isBlank())
        .map(String::trim)
        .collect(Collectors.joining(" "));
  }

  private Long currentAccountId() {
    AuditContext.Actor actor = AuditContext.current();
    return actor == null ? null : actor.accountId();
  }

  /** Só o administrador gere certificados (sem contas, o sistema não limita ninguém). */
  private void requireAdmin() {
    AuditContext.Actor actor = AuditContext.current();
    if (actor != null && !UserAccount.ADMIN.equals(actor.kind())) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Só o administrador gere os certificados");
    }
  }

  private Long requireHr() {
    Long accountId = currentAccountId();
    Long staffId = accountId == null ? null
        : accounts.findById(accountId)
            .filter(account -> UserAccount.STAFF.equals(account.getKind()))
            .map(UserAccount::getStaffId).orElse(null);
    boolean hr = staffId != null && staff.findById(staffId)
        .map(member -> "hr".equals(member.getStaffType())).orElse(false);
    if (!hr) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Só o RH vê os certificados compartilhados");
    }
    return staffId;
  }

  private String write(CertificateContent content) {
    try {
      return mapper.writeValueAsString(content);
    } catch (JsonProcessingException error) {
      throw bad("Não foi possível guardar a informação do certificado");
    }
  }

  private CertificateContent read(String json) {
    try {
      return mapper.readValue(json, CertificateContent.class).normalized();
    } catch (JsonProcessingException error) {
      return new CertificateContent("", "", "", "", "", List.of());
    }
  }

  private static ResponseStatusException bad(String message) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }
}
