package mz.lhuvuka.certificates;

import mz.lhuvuka.common.TextNormalizer;
import mz.lhuvuka.courses.Course;
import mz.lhuvuka.courses.CourseRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.audit.AuditContext;
import mz.lhuvuka.certificates.CertificateDtos.Candidate;
import mz.lhuvuka.certificates.CertificateDtos.CreateRequest;
import mz.lhuvuka.certificates.CertificateDtos.Model;
import mz.lhuvuka.certificates.CertificateDtos.Response;
import mz.lhuvuka.common.StaffCodes;
import mz.lhuvuka.common.StudentCodes;
import mz.lhuvuka.pautas.PautaResponse;
import mz.lhuvuka.pautas.PautaService;
import mz.lhuvuka.settings.SystemDate;
import mz.lhuvuka.staff.StaffMember;
import mz.lhuvuka.staff.StaffRepository;
import mz.lhuvuka.students.Student;
import mz.lhuvuka.students.StudentEnrollment;
import mz.lhuvuka.students.StudentEnrollmentRepository;
import mz.lhuvuka.students.StudentRepository;
import mz.lhuvuka.tasks.TaskService;
import mz.lhuvuka.users.UserAccount;
import mz.lhuvuka.users.UserAccountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class CertificateService {
  public static final String ISSUED = "ISSUED";
  public static final String SHARED = "SHARED";
  public static final String RECEIVED = "RECEIVED";
  public static final String PRINTED = "PRINTED";
  public static final String DELIVERED = "DELIVERED";

  /** Modelos disponíveis; cada novo modelo entra aqui e no catálogo do frontend. */
  public static final String INFORMATICS_BASIC_ADVANCED = "INFORMATICS_BASIC_ADVANCED";

  public static final String TEACHING_METHODOLOGIES = "TEACHING_METHODOLOGIES";

  /** Certificado de Curso de Inglês (QECR), com as notas dos exames no verso. */
  public static final String ENGLISH_COURSE_CERTIFICATE = "ENGLISH_COURSE_CERTIFICATE";

  /** Componentes do exame de Inglês na pauta: Reading, Writing, Grammar, Listening e Speaking. */
  private static final List<String> ENGLISH_EXAMS = List.of("ERD", "EWR", "EGR", "ELI", "ESP");

  /** Declaração de conclusão (modelo de declaração: número DEC e sem dizeres adicionais). */
  public static final String MANDARIN_LEVEL_1_DECLARATION = "MANDARIN_LEVEL_1_DECLARATION";

  /** Declaração de conclusão de um nível do curso de Inglês (QECR). */
  public static final String ENGLISH_LEVEL_DECLARATION = "ENGLISH_LEVEL_DECLARATION";

  /** Declaração de conclusão de um nível do curso de Informática. */
  public static final String INFORMATICS_LEVEL_DECLARATION = "INFORMATICS_LEVEL_DECLARATION";

  /** Declaração de Informática (Excel), sem nível. */
  public static final String INFORMATICS_LEVEL_DECLARATION_2 = "INFORMATICS_LEVEL_DECLARATION_2";

  /** Iguais aos dois modelos de Informática, com o curso fixo «Informática, do nível Básico ao Avançado». */
  public static final String INFORMATICS_BASIC_ADVANCED_DECLARATION_1 =
      "INFORMATICS_BASIC_ADVANCED_DECLARATION_1";

  public static final String INFORMATICS_BASIC_ADVANCED_DECLARATION_2 =
      "INFORMATICS_BASIC_ADVANCED_DECLARATION_2";

  /** Diploma de Honra: qualquer curso e nível, sem pauta nem restrições; numeração DH000001. */
  public static final String HONOR_DIPLOMA = "HONOR_DIPLOMA";

  /** Modelos que são declarações (têm a sua própria numeração anual). */
  private static final Set<String> DECLARATIONS = Set.of(
      MANDARIN_LEVEL_1_DECLARATION, ENGLISH_LEVEL_DECLARATION, INFORMATICS_LEVEL_DECLARATION,
      INFORMATICS_LEVEL_DECLARATION_2, INFORMATICS_BASIC_ADVANCED_DECLARATION_1,
      INFORMATICS_BASIC_ADVANCED_DECLARATION_2);

  /** Modelos que não contam para a numeração dos certificados. */
  private static final Set<String> OWN_NUMBERING = Stream
      .concat(DECLARATIONS.stream(), Stream.of(HONOR_DIPLOMA))
      .collect(Collectors.toUnmodifiableSet());

  private static final List<Model> MODELS = List.of(
      new Model(HONOR_DIPLOMA, "Diploma de Honra"),
      new Model(INFORMATICS_BASIC_ADVANCED, "Certificado - Curso de Informática"),
      new Model(TEACHING_METHODOLOGIES, "Certificado - Curso de Metodologias de Ensino"),
      new Model(ENGLISH_COURSE_CERTIFICATE, "Certificado - Curso de Inglês"),
      new Model(MANDARIN_LEVEL_1_DECLARATION, "Declaração de Nível - Curso de Mandarim"),
      new Model(ENGLISH_LEVEL_DECLARATION, "Declaração de Nível - Curso de Inglês"),
      new Model(INFORMATICS_LEVEL_DECLARATION,
          "Declaração de Nível - Curso de Informática - modelo 1"),
      new Model(INFORMATICS_LEVEL_DECLARATION_2,
          "Declaração de Nível - Curso de Informática - modelo 2"),
      new Model(INFORMATICS_BASIC_ADVANCED_DECLARATION_1,
          "Declaração de Nível - Curso de Informática - Nível Básico ao Avançado - modelo 1"),
      new Model(INFORMATICS_BASIC_ADVANCED_DECLARATION_2,
          "Declaração de Nível - Curso de Informática - Nível Básico ao Avançado - modelo 2"));

  private static final ZoneId MAPUTO = ZoneId.of("Africa/Maputo");

  /** Assina todos os certificados; não é editável. */
  public static final String DIRECTOR_NAME = "Etelvino J. Dgedge";

  private static final String[] MONTHS = {
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  };

  private final CourseRepository courses;
  private final CertificateRepository certificates;
  private final PautaService pautas;
  private final StudentRepository students;
  private final StudentEnrollmentRepository enrollments;
  private final StaffRepository staff;
  private final UserAccountRepository accounts;
  private final ObjectMapper mapper;
  private final JdbcTemplate jdbc;

  public List<Model> models() {
    return MODELS;
  }

  // ---------------------------------------------------------------- administrador

  /** Pautas aprovadas, com nota final positiva, que ainda não têm certificado deste modelo. */
  @Transactional(readOnly = true)
  public List<Candidate> candidates(String modelCode) {
    requireAdmin();
    String model = requireModel(modelCode);
    if (HONOR_DIPLOMA.equals(model)) return diplomaCandidates();
    List<Candidate> result = new ArrayList<>();
    List<PautaResponse> approved = pautas.list(null, null, "APPROVED");
    Set<Long> certifiedPautas = certifiedPautaIds();
    Set<String> certifiedCourses = certifiedStudentCourses(approved, certifiedPautas);
    for (PautaResponse pauta : approved) {
      Integer average = averageOf(pauta);
      if (average == null || !"APPROVED".equals(pauta.result())) continue;
      if (certifiedPautas.contains(pauta.id())
          || certifiedCourses.contains(studentCourseKey(pauta))) continue;
      if (!fitsCourse(model, pauta.courseName())) continue;
      if (ENGLISH_COURSE_CERTIFICATE.equals(model) && examScoresOf(pauta).isEmpty()) continue;
      StudentEnrollment enrollment = enrollmentOf(pauta.studentId(), pauta.courseId());
      LocalDate[] period = periodOf(enrollment);
      result.add(new Candidate(
          pauta.id(), pauta.studentId(), pauta.studentCode(), pauta.studentName(),
          pauta.courseId(), pauta.courseName(), pauta.categoryName(), pauta.levelName(),
          pauta.modalityName(), pauta.academicYear(), average, period[0], period[1],
          durationOf(enrollment)));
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
    if (request != null && HONOR_DIPLOMA.equals(request.modelCode())) {
      return createDiploma(request);
    }
    if (request == null || request.pautaId() == null) {
      throw bad("Seleccione o estudante (pauta) do certificado");
    }
    String model = requireModel(request.modelCode());
    List<PautaResponse> approved = pautas.list(null, null, "APPROVED");
    PautaResponse pauta = approved.stream()
        .filter(item -> request.pautaId().equals(item.id()))
        .findFirst()
        .orElseThrow(() -> bad("A pauta não está aprovada"));
    Integer average = averageOf(pauta);
    if (average == null || !"APPROVED".equals(pauta.result())) {
      throw bad("O estudante não tem média final positiva na pauta");
    }
    String debt = pautas.debtReason(pauta.studentId());
    if (debt != null) {
      pautas.notifyDocumentBlocked(
          pauta.studentId(), isDeclarationModel(model) ? "declaração" : "certificado", debt);
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "BLOQUEADO: o estudante tem dívidas por regularizar — " + debt);
    }
    Set<Long> certifiedPautas = certifiedPautaIds();
    if (certifiedPautas.contains(pauta.id())
        || certifiedStudentCourses(approved, certifiedPautas).contains(studentCourseKey(pauta))) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT,
          "Este estudante já tem certificado neste curso e não pode voltar a ser certificado");
    }
    if (!fitsCourse(model, pauta.courseName())) {
      throw bad(switch (model) {
        case ENGLISH_COURSE_CERTIFICATE -> "Este certificado só se aplica a estudantes do curso de Inglês";
        case ENGLISH_LEVEL_DECLARATION -> "Esta declaração só se aplica a estudantes do curso de Inglês";
        case INFORMATICS_LEVEL_DECLARATION, INFORMATICS_LEVEL_DECLARATION_2,
            INFORMATICS_BASIC_ADVANCED_DECLARATION_1, INFORMATICS_BASIC_ADVANCED_DECLARATION_2 ->
            "Esta declaração só se aplica a estudantes do curso de Informática";
        default -> "Esta declaração só se aplica a estudantes do curso de Língua Mandarim";
      });
    }
    if (ENGLISH_COURSE_CERTIFICATE.equals(model) && examScoresOf(pauta).isEmpty()) {
      throw bad("A pauta não tem as notas dos exames de Reading, Writing, Grammar, Listening e Speaking");
    }
    Student student = students.findById(pauta.studentId())
        .orElseThrow(() -> bad("O estudante não foi encontrado"));
    CertificateContent content = forModel(model, newContent(pauta, request.content()));
    Certificate certificate = new Certificate();
    certificate.setModelCode(model);
    certificate.setStudentId(pauta.studentId());
    certificate.setPautaEntryId(pauta.id());
    certificate.setFinalAverage(average);
    certificate.setContent(write(content));
    certificate.setCreatedByAccountId(currentAccountId());
    certificate = certificates.save(certificate);
    certificate.setCertificateNumber(numberOf(student, certificate));
    return responses(List.of(certificates.save(certificate))).get(0);
  }

  /** Todos os estudantes inscritos (um por estudante e curso): o diploma não tem restrições. */
  private List<Candidate> diplomaCandidates() {
    Map<String, StudentEnrollment> byStudentCourse = new LinkedHashMap<>();
    for (StudentEnrollment item : enrollments.findAllByOrderByCreatedAtDescIdDesc()) {
      if (item.getCourse() == null) continue;
      byStudentCourse.putIfAbsent(
          item.getStudent().getId() + ":" + item.getCourse().getId(), item);
    }
    Map<Long, Student> studentMap = students.findAllById(byStudentCourse.values().stream()
            .map(item -> item.getStudent().getId()).collect(Collectors.toSet())).stream()
        .collect(Collectors.toMap(Student::getId, student -> student));
    return byStudentCourse.values().stream().map(item -> {
      Student student = studentMap.get(item.getStudent().getId());
      LocalDate[] period = periodOf(item.getEnrollmentDate() == null ? null : item);
      int year = item.getEnrollmentDate() == null
          ? SystemDate.today().getYear() : item.getEnrollmentDate().getYear();
      return new Candidate(
          null, student.getId(), StudentCodes.of(student), studentName(student),
          item.getCourse().getId(), item.getCourseName(), item.getCategoryName(),
          item.getLevelName(), item.getModalityName(), year, null, period[0], period[1],
          durationOf(item));
    }).toList();
  }

  /** Gera um Diploma de Honra: sem pauta, média, dívidas ou limite por estudante. */
  private Response createDiploma(CreateRequest request) {
    if (request.studentId() == null || request.courseId() == null) {
      throw bad("Seleccione o curso e o estudante do diploma");
    }
    Student student = students.findById(request.studentId())
        .orElseThrow(() -> bad("O estudante não foi encontrado"));
    StudentEnrollment enrollment = enrollments
        .findAllByStudentIdOrderByCreatedAtDescIdDesc(student.getId()).stream()
        .filter(item -> item.getCourse() != null
            && request.courseId().equals(item.getCourse().getId()))
        .findFirst()
        .orElseThrow(() -> bad("O estudante não está inscrito neste curso"));
    LocalDate[] range = periodOf(enrollment.getEnrollmentDate() == null ? null : enrollment);
    CertificateContent content = forModel(HONOR_DIPLOMA, merged(new CertificateContent(
        enrollment.getCourseName(), periodText(range[0], range[1]), durationOf(enrollment), "",
        DIRECTOR_NAME, "", List.of(), enrollment.getLevelName()), request.content()));
    // Um de cada vez, para a numeração DH não se repetir (liberta no fim da transacção).
    jdbc.queryForList("SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtext('diploma_number'))) l");
    Certificate certificate = new Certificate();
    certificate.setModelCode(HONOR_DIPLOMA);
    certificate.setStudentId(student.getId());
    certificate.setContent(write(content));
    certificate.setCreatedByAccountId(currentAccountId());
    certificate = certificates.save(certificate);
    certificate.setCertificateNumber(numberOf(student, certificate));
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
    certificate.setContent(write(forModel(certificate.getModelCode(), editedContent(
        read(certificate.getContent()), request == null ? null : request.content()))));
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
    if (certificate.getPrintedAt() != null) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "O certificado já foi impresso e não pode ser reencaminhado");
    }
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

  /** Certificados e declarações do estudante que já foram impressos (menu Achievements). */
  @Transactional(readOnly = true)
  public List<Response> printedFor(Long studentId) {
    return responses(certificates.findAllByStudentIdAndPrintedAtIsNotNullOrderByPrintedAtDesc(studentId));
  }

  public static boolean isDeclarationModel(String modelCode) {
    return DECLARATIONS.contains(modelCode);
  }

  /** O RH marca como impresso um certificado que já recebeu. */
  @Transactional
  public Response markPrinted(Long id) {
    Certificate certificate = ownedByHr(id);
    if (certificate.getReceivedAt() == null) {
      throw bad("Confirme primeiro a recepção do certificado");
    }
    if (certificate.getPrintedAt() == null) {
      certificate.setPrintedAt(Instant.now());
      certificate = certificates.save(certificate);
    }
    return responses(List.of(certificate)).get(0);
  }

  /** O RH marca como entregue um certificado que já imprimiu. */
  @Transactional
  public Response markDelivered(Long id) {
    Certificate certificate = ownedByHr(id);
    if (certificate.getPrintedAt() == null) {
      throw bad("Marque primeiro o certificado como impresso");
    }
    if (certificate.getDeliveredAt() == null) {
      certificate.setDeliveredAt(Instant.now());
      certificate = certificates.save(certificate);
    }
    return responses(List.of(certificate)).get(0);
  }

  private Certificate ownedByHr(Long id) {
    Long self = requireHr();
    Certificate certificate = find(id);
    if (!self.equals(certificate.getSharedToId())) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Este certificado não foi compartilhado consigo");
    }
    return certificate;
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
            "CERTIFICATE", titleWord(item) + " recebido",
            hrNames.getOrDefault(item.getSharedToId(), "O RH") + " recebeu o " + documentWord(item) + " de "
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
            "CERTIFICATE", titleWord(item) + " compartilhado",
            "Recebeu o " + documentWord(item) + " de " + names.getOrDefault(item.getStudentId(), "estudante")
                + " (" + item.getCertificateNumber() + ")",
            "pending", item.getSharedAt().atZone(MAPUTO).toLocalDate()));
      }
    }
    return notices;
  }

  // ------------------------------------------------------------------ auxiliares

  private static String documentWord(Certificate item) {
    return HONOR_DIPLOMA.equals(item.getModelCode()) ? "diploma" : "certificado";
  }

  private static String titleWord(Certificate item) {
    return HONOR_DIPLOMA.equals(item.getModelCode()) ? "Diploma" : "Certificado";
  }

  private Integer averageOf(PautaResponse pauta) {
    if (pauta.finalAverage() != null) return pauta.finalAverage();
    return pauta.finalValue() == null ? null : pauta.finalValue().setScale(0,
        java.math.RoundingMode.HALF_UP).intValue();
  }

  /** Notas dos cinco exames de Inglês lançadas na pauta; vazio se faltar alguma. */
  private static Map<String, BigDecimal> examScoresOf(PautaResponse pauta) {
    Map<String, BigDecimal> scores = new LinkedHashMap<>();
    if (pauta.fields() != null) {
      pauta.fields().stream()
          .filter(field -> ENGLISH_EXAMS.contains(field.code()) && field.value() != null)
          .forEach(field -> scores.put(field.code(), field.value()));
    }
    return scores.size() == ENGLISH_EXAMS.size() ? scores : Map.of();
  }

  /** Inscrição do estudante no curso (a mais recente com data de inscrição). */
  private StudentEnrollment enrollmentOf(Long studentId, Long courseId) {
    return enrollments.findAllByStudentIdOrderByCreatedAtDescIdDesc(studentId).stream()
        .filter(item -> item.getCourse() != null && courseId.equals(item.getCourse().getId()))
        .filter(item -> item.getEnrollmentDate() != null)
        .findFirst()
        .orElse(null);
  }

  /** Início e fim previstos do curso, a partir da inscrição e da duração. */
  private LocalDate[] periodOf(StudentEnrollment enrollment) {
    if (enrollment == null) return new LocalDate[] {null, null};
    LocalDate start = enrollment.getEnrollmentDate();
    int months = enrollment.getDurationMonths() == null || enrollment.getDurationMonths() < 1
        ? 1 : enrollment.getDurationMonths();
    return new LocalDate[] {start, start.plusMonths(months - 1L)};
  }

  private Integer durationOf(StudentEnrollment enrollment) {
    return enrollment == null || enrollment.getDurationMonths() == null
        || enrollment.getDurationMonths() < 1 ? null : enrollment.getDurationMonths();
  }

  /** «Abril a Setembro de 2026» (ou com os anos, se mudam). */
  static String periodText(LocalDate start, LocalDate end) {
    if (start == null && end == null) return "";
    if (start == null || end == null) {
      LocalDate only = start != null ? start : end;
      return MONTHS[only.getMonthValue() - 1] + " de " + only.getYear();
    }
    if (start.getYear() == end.getYear() && start.getMonthValue() == end.getMonthValue()) {
      return MONTHS[start.getMonthValue() - 1] + " de " + start.getYear();
    }
    if (start.getYear() == end.getYear()) {
      return MONTHS[start.getMonthValue() - 1] + " a " + MONTHS[end.getMonthValue() - 1]
          + " de " + end.getYear();
    }
    return MONTHS[start.getMonthValue() - 1] + " de " + start.getYear() + " a "
        + MONTHS[end.getMonthValue() - 1] + " de " + end.getYear();
  }

  /**
   * Conteúdo de um certificado novo: curso, período, duração e director vêm do sistema (o pedido
   * só pode trazer a data de emissão e os dizeres da página 2).
   */
  private CertificateContent newContent(PautaResponse pauta, CertificateContent requested) {
    StudentEnrollment enrollment = enrollmentOf(pauta.studentId(), pauta.courseId());
    LocalDate[] range = periodOf(enrollment);
    String period = periodText(range[0], range[1]);
    if (period.isEmpty()) period = String.valueOf(pauta.academicYear());
    return merged(new CertificateContent(
        pauta.courseName(), period, durationOf(enrollment), "", DIRECTOR_NAME, "", List.of(),
        pauta.levelName(), examScoresOf(pauta)),
        requested);
  }

  /** Edição: só a data de emissão e os dizeres da página 2 mudam; o resto fica como foi emitido. */
  private CertificateContent editedContent(CertificateContent stored, CertificateContent requested) {
    return merged(stored.normalized(), requested);
  }

  private CertificateContent merged(CertificateContent base, CertificateContent requested) {
    CertificateContent extra = requested == null ? null : requested.normalized();
    String issueDate = extra == null || extra.issueDate().isEmpty()
        ? (base.issueDate() == null || base.issueDate().isEmpty()
            ? SystemDate.today().toString() : base.issueDate())
        : extra.issueDate();
    List<String> statements = extra == null ? base.normalized().statements() : extra.statements();
    return new CertificateContent(
        base.courseName(), base.period(), base.durationMonths(), "", DIRECTOR_NAME,
        issueDate, statements, base.levelName(), base.examScores(),
        requested == null || requested.language() == null
            ? base.language() : requested.language()).normalized();
  }

  /** As declarações e o diploma não têm página 2: não levam dizeres adicionais. */
  private CertificateContent forModel(String model, CertificateContent content) {
    if (!OWN_NUMBERING.contains(model)) return content;
    return new CertificateContent(
        content.courseName(), content.period(), content.durationMonths(), content.trainerName(),
        content.directorName(), content.issueDate(), List.of(), content.levelName(),
        content.examScores(), content.language());
  }

  /** Pautas que já têm certificado ou declaração, de qualquer modelo. */
  private Set<Long> certifiedPautaIds() {
    return certificates.findAll().stream()
        .map(Certificate::getPautaEntryId)
        .filter(java.util.Objects::nonNull)
        .collect(Collectors.toSet());
  }

  /** Pares estudante/curso já certificados (mesmo que a pauta seja de outro ano lectivo). */
  private static Set<String> certifiedStudentCourses(
      List<PautaResponse> approved, Set<Long> certifiedPautas) {
    return approved.stream()
        .filter(item -> certifiedPautas.contains(item.id()))
        .map(CertificateService::studentCourseKey)
        .collect(Collectors.toSet());
  }

  private static String studentCourseKey(PautaResponse pauta) {
    return pauta.studentId() + ":" + pauta.courseId();
  }

  /** Declarações específicas de um curso só se aplicam a esse curso. */
  private static boolean fitsCourse(String model, String courseName) {
    if (MANDARIN_LEVEL_1_DECLARATION.equals(model)) return isMandarin(courseName);
    if (ENGLISH_LEVEL_DECLARATION.equals(model)
        || ENGLISH_COURSE_CERTIFICATE.equals(model)) {
      return isEnglish(courseName);
    }
    if (INFORMATICS_LEVEL_DECLARATION.equals(model)
        || INFORMATICS_BASIC_ADVANCED_DECLARATION_1.equals(model)) {
      return plain(courseName).contains("informatic");
    }
    if (INFORMATICS_LEVEL_DECLARATION_2.equals(model)
        || INFORMATICS_BASIC_ADVANCED_DECLARATION_2.equals(model)) {
      String course = plain(courseName);
      return course.contains("informatic") || course.contains("excel");
    }
    return true;
  }

  private static boolean isEnglish(String courseName) {
    String plain = plain(courseName);
    return plain.contains("ingles") || plain.contains("english");
  }

  /** Minúsculas e sem acentos, para comparar nomes de cursos. */
  private static String plain(String value) {
    if (value == null) return "";
    return java.text.Normalizer.normalize(value, java.text.Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
  }

  private static boolean isMandarin(String courseName) {
    return courseName != null && courseName.toLowerCase(Locale.ROOT).contains("mandarim");
  }

  /**
   * Número do documento. Certificado: código do estudante + sequência (4 dígitos) dos
   * certificados do ano, p. ex. CACOIN2026010001. Declaração: CACOIN-{ano}-DEC{sequência das
   * declarações do ano, 4 dígitos}, p. ex. CACOIN-2026-DEC0001. Diploma de Honra: DH seguido da
   * sequência de todos os diplomas (6 dígitos), p. ex. DH000001.
   */
  private String numberOf(Student student, Certificate certificate) {
    if (HONOR_DIPLOMA.equals(certificate.getModelCode())) {
      return String.format(Locale.ROOT, "DH%06d",
          certificates.countByModelCodeAndIdLessThanEqual(HONOR_DIPLOMA, certificate.getId()));
    }
    int year = certificate.getCreatedAt().atZone(MAPUTO).getYear();
    Instant yearStart = LocalDate.of(year, 1, 1).atStartOfDay(MAPUTO).toInstant();
    if (DECLARATIONS.contains(certificate.getModelCode())) {
      long sequence = certificates.countByModelCodeInAndCreatedAtGreaterThanEqualAndIdLessThanEqual(
          DECLARATIONS, yearStart, certificate.getId());
      return String.format(Locale.ROOT, "CACOIN-%d-DEC%04d", year, sequence);
    }
    long sequence = certificates.countByModelCodeNotInAndCreatedAtGreaterThanEqualAndIdLessThanEqual(
        OWN_NUMBERING, yearStart, certificate.getId());
    return StudentCodes.of(student) + String.format(Locale.ROOT, "%04d", sequence);
  }

  private String requireModel(String code) {
    return MODELS.stream().map(Model::code).filter(item -> item.equals(code)).findFirst()
        .orElseThrow(() -> bad("O modelo de certificado não existe"));
  }

  private Certificate find(Long id) {
    return certificates.findById(id).orElseThrow(() -> new ResponseStatusException(
        HttpStatus.NOT_FOUND, "O certificado não foi encontrado"));
  }

  /** Nível seguinte, entre os níveis registados para o curso com este nome. */
  @Transactional(readOnly = true)
  public String nextLevel(String courseName, String levelName) {
    return nextLevel(courses.findAll(), courseName, levelName);
  }

  private static String nextLevel(List<Course> all, String courseName, String levelName) {
    String course = CourseLevels.plain(courseName);
    return CourseLevels.next(levelName, all.stream()
        .filter(item -> CourseLevels.plain(item.getName()).equals(course) && item.getLevel() != null)
        .map(item -> TextNormalizer.toDisplay(item.getLevel().getName()))
        .distinct()
        .toList());
  }

  private List<Response> responses(List<Certificate> items) {
    List<Course> allCourses = courses.findAll();
    Map<Long, Student> studentMap = students.findAllById(
        items.stream().map(Certificate::getStudentId).collect(Collectors.toSet())).stream()
        .collect(Collectors.toMap(Student::getId, student -> student));
    Map<Long, StaffMember> staffMap = staff.findAllById(
        items.stream().map(Certificate::getSharedToId).filter(java.util.Objects::nonNull)
            .collect(Collectors.toSet())).stream()
        .collect(Collectors.toMap(StaffMember::getId, member -> member));
    Map<Long, PautaResponse> pautaMap = pautas.list(null, null, "APPROVED").stream()
        .collect(Collectors.toMap(PautaResponse::id, pauta -> pauta, (first, second) -> first));
    return items.stream().map(item -> {
      Student student = studentMap.get(item.getStudentId());
      PautaResponse pauta = pautaMap.get(item.getPautaEntryId());
      StaffMember hr = item.getSharedToId() == null ? null : staffMap.get(item.getSharedToId());
      String status = item.getDeliveredAt() != null ? DELIVERED
          : item.getPrintedAt() != null ? PRINTED
          : item.getReceivedAt() != null ? RECEIVED
          : item.getSharedToId() != null ? SHARED : ISSUED;
      CertificateContent stored = read(item.getContent());
      CertificateContent shown = stored.withNextLevel(
          nextLevel(allCourses, stored.courseName(), stored.levelName()));
      return new Response(
          item.getId(), item.getCertificateNumber(), item.getModelCode(),
          MODELS.stream().filter(model -> model.code().equals(item.getModelCode()))
              .map(Model::name).findFirst().orElse(item.getModelCode()),
          item.getStudentId(),
          student == null ? "" : StudentCodes.of(student),
          student == null ? "" : studentName(student),
          item.getFinalAverage(), shown, status, item.getCreatedAt(),
          item.getSharedToId(),
          hr == null ? null : StaffCodes.of(hr),
          hr == null ? null : StaffCodes.fullName(hr),
          item.getSharedAt(), item.getReceivedAt(), item.getPrintedAt(), item.getDeliveredAt(),
          student == null ? null : student.getPhone(),
          pauta == null ? null : pauta.courseId(),
          pauta == null ? stored.courseName() : pauta.courseName(),
          pauta == null ? null : pauta.categoryName(),
          pauta == null ? stored.levelName() : pauta.levelName(),
          pauta == null ? null : pauta.modalityName());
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
      return new CertificateContent("", "", null, "", "", "", List.of());
    }
  }

  private static ResponseStatusException bad(String message) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }
}
