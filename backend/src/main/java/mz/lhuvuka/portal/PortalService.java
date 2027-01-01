package mz.lhuvuka.portal;

import mz.lhuvuka.assessments.AssessmentGradeRepository;
import mz.lhuvuka.assessments.AssessmentGrade;
import mz.lhuvuka.assessments.GradeModels;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import mz.lhuvuka.photos.PersonPhotoService;
import mz.lhuvuka.settings.SystemSettings;
import mz.lhuvuka.settings.SystemSettingsRepository;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.attendances.AttendanceNotification;
import mz.lhuvuka.attendances.AttendanceNotificationRepository;
import mz.lhuvuka.attendances.AttendanceRecordResponse;
import mz.lhuvuka.attendances.AttendanceService;
import mz.lhuvuka.certificates.CertificateService;
import mz.lhuvuka.attendances.AttendanceSettingsService;
import mz.lhuvuka.common.StudentCodes;
import mz.lhuvuka.common.RichText;
import mz.lhuvuka.common.TextNormalizer;
import mz.lhuvuka.courses.Course;
import mz.lhuvuka.dashboard.DashboardDtos;
import mz.lhuvuka.exams.ExamRegistrationService;
import mz.lhuvuka.graduations.GraduationRegistrationService;
import mz.lhuvuka.mobilemoney.MobileMoneyDtos;
import mz.lhuvuka.mobilemoney.MobileMoneyPayables;
import mz.lhuvuka.mobilemoney.MobileMoneyService;
import mz.lhuvuka.modules.Module;
import mz.lhuvuka.modules.ModuleRepository;
import mz.lhuvuka.modules.disciplines.Discipline;
import mz.lhuvuka.modules.disciplines.DisciplineRepository;
import mz.lhuvuka.onlineclasses.OnlineLesson;
import mz.lhuvuka.onlineclasses.OnlineLessonRepository;
import mz.lhuvuka.onlineclasses.OnlineMaterial;
import mz.lhuvuka.onlineclasses.OnlineMaterialRepository;
import mz.lhuvuka.pautas.PautaBlockNotice;
import mz.lhuvuka.pautas.PautaBlockNoticeRepository;
import mz.lhuvuka.pautas.PautaService;
import mz.lhuvuka.notifications.NotificationMessage;
import mz.lhuvuka.notifications.NotificationMessageRepository;
import mz.lhuvuka.requests.StudentRequestDtos;
import mz.lhuvuka.requests.StudentRequestService;
import mz.lhuvuka.requests.StudentRequestSettingsService;
import mz.lhuvuka.settings.SystemDate;
import mz.lhuvuka.staff.StaffCourseAssignment;
import mz.lhuvuka.staff.StaffCourseAssignmentRepository;
import mz.lhuvuka.staff.StaffMember;
import mz.lhuvuka.students.Student;
import mz.lhuvuka.students.StudentEnrollment;
import mz.lhuvuka.students.StudentEnrollmentRepository;
import mz.lhuvuka.students.StudentFeeChargeResponse;
import mz.lhuvuka.students.StudentFeeService;
import mz.lhuvuka.students.StudentRepository;
import mz.lhuvuka.students.exams.StudentExamGrade;
import mz.lhuvuka.students.exams.StudentExamGradeRepository;
import mz.lhuvuka.students.tests.StudentTestGrade;
import mz.lhuvuka.students.tests.StudentTestGradeRepository;
import mz.lhuvuka.suspensions.SuspensionRegistrationService;
import mz.lhuvuka.tests.TestRegistrationService;
import mz.lhuvuka.uniforms.UniformOrderService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class PortalService {
  private static final Locale PT = Locale.forLanguageTag("pt-MZ");
  private static final Map<String, String> FEE_TYPES =
      Map.of("MONTHLY", "Mensalidade", "ENROLLMENT", "Inscrição", "MANUAL", "Manual");

  private final StudentRepository students;
  private final StudentEnrollmentRepository enrollments;
  private final StudentFeeService fees;
  private final PersonPhotoService photos;
  private final SystemSettingsRepository systemSettings;
  private final StudentExamGradeRepository examGrades;
  private final StudentTestGradeRepository testGrades;
  private final AssessmentGradeRepository assessmentGrades;
  private final ExamRegistrationService examRegistrations;
  private final TestRegistrationService testRegistrations;
  private final PautaService pautas;
  private final PautaBlockNoticeRepository pautaNotices;
  private final AttendanceService attendances;
  private final AttendanceSettingsService attendanceSettings;
  private final AttendanceNotificationRepository attendanceNotifications;
  private final StudentRequestService requests;
  private final StudentRequestSettingsService requestSettings;
  private final NotificationMessageRepository notificationMessages;
  private final UniformOrderService uniforms;
  private final GraduationRegistrationService graduations;
  private final SuspensionRegistrationService suspensions;
  private final MobileMoneyPayables payables;
  private final MobileMoneyService mobileMoney;
  private final ModuleRepository modules;
  private final DisciplineRepository disciplines;
  private final OnlineLessonRepository onlineLessons;
  private final OnlineMaterialRepository onlineMaterials;
  private final StaffCourseAssignmentRepository staffAssignments;
  private final CertificateService certificates;

  @Transactional
  public PortalDtos.Profile profile(Long studentId) {
    Student student = student(studentId);
    StudentEnrollment enrollment = enrollments
        .findFirstByStudentIdOrderByCreatedAtDescIdDesc(studentId).orElse(null);
    LocalDate enrollmentDate = enrollment == null ? null
        : enrollment.getEnrollmentDate() != null ? enrollment.getEnrollmentDate()
        : enrollment.getCreatedAt() == null ? null
        : enrollment.getCreatedAt().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
    return new PortalDtos.Profile(
        StudentCodes.of(student),
        name(student),
        student.getPhone(),
        student.getEmail(),
        student.getBiNumber(),
        enrollment == null ? null : enrollment.getCourseName(),
        enrollment == null ? null : enrollment.getCategoryName(),
        enrollment == null ? null : enrollment.getLevelName(),
        enrollment == null ? null : enrollment.getModalityName(),
        enrollmentDate,
        enrollment == null ? null : student.isActive() ? "Ativo" : "Inativo");
  }

  /**
   * Dados do cartão digital e da carta de boas-vindas. A data de conclusão é a data de inscrição
   * mais a duração da inscrição (ou, se faltar, a duração do curso).
   */
  @Transactional(readOnly = true)
  public PortalDtos.Documents documents(Long studentId) {
    Student student = student(studentId);
    PortalDtos.Profile profile = profile(studentId);
    StudentEnrollment enrollment = lastEnrollment(studentId);
    Integer duration = enrollment == null ? null
        : enrollment.getDurationMonths() != null ? enrollment.getDurationMonths()
        : enrollment.getCourse() == null ? null : enrollment.getCourse().getDurationMonths();
    LocalDate end = profile.enrollmentDate() != null && duration != null && duration > 0
        ? profile.enrollmentDate().plusMonths(duration) : null;
    return new PortalDtos.Documents(
        profile.code(),
        profile.name(),
        student.getGender(),
        student.getBirthDate(),
        profile.phone(),
        profile.email(),
        profile.bi(),
        profile.courseName(),
        profile.categoryName(),
        profile.levelName(),
        profile.modalityName(),
        profile.enrollmentDate(),
        duration,
        end,
        profile.enrollmentStatus(),
        student.isActive(),
        academicYearLabel(profile.enrollmentDate()),
        photos.findStudent(studentId).orElse(null));
  }

  /** Dados de cartão de vários estudantes (impressão em lote); ignora ids que não existem. */
  @Transactional(readOnly = true)
  public List<PortalDtos.Documents> documentsFor(List<Long> studentIds) {
    List<PortalDtos.Documents> result = new java.util.ArrayList<>();
    for (Long id : studentIds) {
      if (id != null && students.existsById(id)) {
        result.add(documents(id));
      }
    }
    return result;
  }

  /** Ano académico da data, segundo o mês de início e de fim definidos no sistema. */
  private String academicYearLabel(LocalDate date) {
    if (date == null) {
      return null;
    }
    SystemSettings settings = systemSettings.findById(1L).orElseGet(SystemSettings::new);
    int start = settings.getAcademicYearStartMonth();
    int end = settings.getAcademicYearEndMonth() == null ? 12 : settings.getAcademicYearEndMonth();
    if (start <= end) {
      return String.valueOf(date.getYear());
    }
    int firstYear = date.getMonthValue() >= start ? date.getYear() : date.getYear() - 1;
    return firstYear + "/" + (firstYear + 1);
  }

  @Transactional
  public PortalDtos.Payments payments(Long studentId) {
    Student student = student(studentId);
    LocalDate today = SystemDate.today();
    List<StudentFeeChargeResponse> own = ownCharges(studentId);
    List<PortalDtos.Charge> charges = own.stream()
        .sorted(Comparator.comparing(StudentFeeChargeResponse::dueDate,
            Comparator.nullsLast(Comparator.naturalOrder())))
        .map(charge -> new PortalDtos.Charge(
            charge.id(),
            charge.description(),
            charge.periodLabel(),
            FEE_TYPES.getOrDefault(charge.feeType(), charge.feeType()),
            charge.dueDate(),
            money(charge.amount()),
            money(charge.paidAmount()),
            money(charge.balance()),
            charge.status(),
            money(charge.balance()).signum() > 0
                && charge.dueDate() != null && charge.dueDate().isBefore(today),
            charge.courseName()))
        .toList();
    BigDecimal billed = sum(charges, PortalDtos.Charge::amount);
    BigDecimal paid = sum(charges, PortalDtos.Charge::paidAmount);
    BigDecimal balance = sum(charges, PortalDtos.Charge::balance);
    BigDecimal overdue = charges.stream().filter(PortalDtos.Charge::overdue)
        .map(PortalDtos.Charge::balance).reduce(BigDecimal.ZERO, BigDecimal::add);
    List<PortalDtos.PaymentLine> history = own.stream()
        .flatMap(charge -> charge.payments().stream().map(payment -> new PortalDtos.PaymentLine(
            payment.paymentDate(),
            charge.periodLabel() == null || charge.periodLabel().isBlank()
                ? charge.description() : charge.description() + " — " + charge.periodLabel(),
            payment.amount(),
            payment.method(),
            payment.reference(),
            charge.courseName())))
        .sorted(Comparator.comparing(PortalDtos.PaymentLine::date,
            Comparator.nullsLast(Comparator.reverseOrder())))
        .toList();
    List<MobileMoneyDtos.PayableGroup> pending = payables.forCode(StudentCodes.of(student)).groups();
    List<MobileMoneyDtos.TransactionResponse> mobile = mobileMoney.list().stream()
        .filter(item -> studentId.equals(item.studentId())).toList();
    return new PortalDtos.Payments(billed, paid, balance, overdue, charges, history, pending, mobile);
  }

  @Transactional
  public PortalDtos.Academics academics(Long studentId) {
    Student student = student(studentId);
    String code = StudentCodes.of(student);
    List<AssessmentGrade> registered =
        assessmentGrades.findAllByStudentIdOrderBySheetAcademicYearDescIdAsc(studentId);
    List<PortalDtos.GradeLine> tests = Stream.concat(
        testGrades.findAllByStudentIdWithTest(studentId).stream().map(this::line),
        registered.stream()
            .filter(item -> !item.getComponent().startsWith("E"))
            .map(this::line)).toList();
    List<PortalDtos.GradeLine> exams = Stream.concat(
        examGrades.findAllByStudentIdWithExam(studentId).stream().map(this::line),
        registered.stream()
            .filter(item -> item.getComponent().startsWith("E"))
            .map(this::line)).toList();
    return new PortalDtos.Academics(
        tests,
        exams,
        pautas.list(null, null).stream().filter(row -> code.equalsIgnoreCase(row.studentCode()) && "APPROVED".equals(row.status())).toList(),
        testRegistrations.list(null).stream().filter(row -> code.equalsIgnoreCase(row.studentCode())).toList(),
        examRegistrations.list(null).stream().filter(row -> code.equalsIgnoreCase(row.studentCode())).toList());
  }

  @Transactional(readOnly = true)
  public PortalDtos.Attendance attendance(Long studentId) {
    List<AttendanceRecordResponse> records = ownAttendance(studentId);
    long absent = records.stream().filter(item -> "ABSENT".equals(item.status())).count();
    long justified = records.stream()
        .filter(item -> "ABSENT".equals(item.status()) && "JUSTIFIED".equals(item.justification()))
        .count();
    long unjustified = absent - justified;
    long present = records.size() - absent;
    BigDecimal rate = records.isEmpty() ? BigDecimal.ZERO
        : BigDecimal.valueOf(present * 100.0 / records.size()).setScale(1, RoundingMode.HALF_UP);
    Integer maxAbsences = attendanceSettings.maxAbsences();
    boolean exceeded = maxAbsences != null && unjustified > maxAbsences;
    return new PortalDtos.Attendance(
        records.size(), present, absent, justified, unjustified, rate,
        maxAbsences,
        exceeded,
        exceeded ? RichText.toPlainText(attendanceSettings.notificationMessage(), false) : null,
        attendanceSettings.justificationFee(),
        records);
  }

  @Transactional(readOnly = true)
  public PortalDtos.Requests requestsOf(Long studentId) {
    return new PortalDtos.Requests(requests.list().stream()
        .filter(item -> studentId.equals(item.studentId())).toList());
  }

  @Transactional(readOnly = true)
  public PortalDtos.Services services(Long studentId) {
    String code = StudentCodes.of(student(studentId));
    return new PortalDtos.Services(
        uniforms.list().stream().filter(row -> code.equalsIgnoreCase(row.studentCode())).toList(),
        graduations.list().stream().filter(row -> code.equalsIgnoreCase(row.studentCode())).toList(),
        suspensions.list().stream().filter(row -> code.equalsIgnoreCase(row.studentCode())).toList());
  }

  @Transactional
  public PortalDtos.Overview overview(Long studentId) {
    PortalDtos.Profile profile = profile(studentId);
    PortalDtos.Payments payments = payments(studentId);
    PortalDtos.Attendance attendance = attendance(studentId);
    PortalDtos.Academics academics = academics(studentId);
    LocalDate today = SystemDate.today();
    YearMonth current = YearMonth.from(today);
    PortalDtos.Charge next = payments.charges().stream()
        .filter(charge -> charge.balance().signum() > 0)
        .min(Comparator.comparing(PortalDtos.Charge::dueDate, Comparator.nullsLast(Comparator.naturalOrder())))
        .orElse(null);
    BigDecimal paidYear = payments.history().stream()
        .filter(line -> line.date() != null && line.date().getYear() == today.getYear())
        .map(PortalDtos.PaymentLine::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    List<PortalDtos.GradeLine> graded = Stream.concat(academics.tests().stream(), academics.exams().stream())
        .filter(line -> !line.absent() && line.grade() != null && line.maxGrade() != null
            && line.maxGrade().signum() > 0)
        .toList();
    BigDecimal average = graded.isEmpty() ? BigDecimal.ZERO : graded.stream()
        .map(line -> line.grade().multiply(BigDecimal.valueOf(100))
            .divide(line.maxGrade(), 4, RoundingMode.HALF_UP))
        .reduce(BigDecimal.ZERO, BigDecimal::add)
        .divide(BigDecimal.valueOf(graded.size()), 1, RoundingMode.HALF_UP);
    long pendingRequests = requestsOf(studentId).items().stream()
        .filter(item -> "PENDING".equals(item.status())).count();
    int pendingCount = payments.pending().stream().mapToInt(group -> group.items().size()).sum();

    List<DashboardDtos.Kpi> kpis = List.of(
        new DashboardDtos.Kpi("balance", "Em dívida", payments.balance(), "money",
            pendingCount + " pagamento(s) por fazer"),
        new DashboardDtos.Kpi("paidYear", "Pago no ano", paidYear, "money", "Ano " + today.getYear()),
        new DashboardDtos.Kpi("attendance", "Presenças", attendance.rate(), "percent",
            attendance.unjustified() + " falta(s) injustificada(s)"
                + (attendance.maxAbsences() == null ? "" : " · limite " + attendance.maxAbsences())),
        new DashboardDtos.Kpi("average", "Média das avaliações", average, "percent",
            graded.size() + " avaliação(ões)"),
        new DashboardDtos.Kpi("requests", "Pedidos pendentes", BigDecimal.valueOf(pendingRequests),
            "number", null));

    List<YearMonth> months = new ArrayList<>();
    for (int offset = 11; offset >= 0; offset--) months.add(current.minusMonths(offset));
    Map<YearMonth, BigDecimal> byMonth = new HashMap<>();
    payments.history().stream().filter(line -> line.date() != null)
        .forEach(line -> byMonth.merge(YearMonth.from(line.date()), line.amount(), BigDecimal::add));
    List<String> labels = months.stream().map(month -> month.getMonth()
        .getDisplayName(TextStyle.SHORT, PT) + "/" + String.valueOf(month.getYear()).substring(2)).toList();
    DashboardDtos.Chart paymentsChart = new DashboardDtos.Chart(
        "payments", "Pagamentos por mês", "line", labels,
        List.of(new DashboardDtos.Series("Pagamentos",
            months.stream().map(month -> byMonth.getOrDefault(month, BigDecimal.ZERO)).toList())));
    Map<String, BigDecimal> presence = new LinkedHashMap<>();
    presence.put("Presenças", BigDecimal.valueOf(attendance.present()));
    presence.put("Faltas", BigDecimal.valueOf(attendance.absent()));
    DashboardDtos.Chart attendanceChart = new DashboardDtos.Chart(
        "attendance", "Presenças", "pie", new ArrayList<>(presence.keySet()),
        List.of(new DashboardDtos.Series("Presenças", new ArrayList<>(presence.values()))));
    List<PortalDtos.GradeLine> lastGraded = graded.stream().limit(8).toList();
    DashboardDtos.Chart gradesChart = new DashboardDtos.Chart(
        "grades", "Avaliações (%)", "bar",
        lastGraded.stream().map(PortalDtos.GradeLine::name).toList(),
        List.of(new DashboardDtos.Series("Avaliações", lastGraded.stream()
            .map(line -> line.grade().multiply(BigDecimal.valueOf(100))
                .divide(line.maxGrade(), 1, RoundingMode.HALF_UP)).toList())));

    return new PortalDtos.Overview(
        profile,
        kpis,
        List.of(paymentsChart, attendanceChart, gradesChart),
        payments.billed(),
        payments.paid(),
        payments.balance(),
        next == null ? null : next.dueDate(),
        next == null ? null : next.balance(),
        payments.history().stream().limit(5).toList(),
        attendance.records().stream().limit(5).toList());
  }

  private List<StudentFeeChargeResponse> ownCharges(Long studentId) {
    return Stream.of("ENROLLMENT", "MANUAL", "MONTHLY")
        .flatMap(type -> fees.list(type).stream())
        .filter(charge -> studentId.equals(charge.studentId()))
        .toList();
  }

  private List<AttendanceRecordResponse> ownAttendance(Long studentId) {
    return attendances.list().stream()
        .filter(item -> studentId.equals(item.studentId()))
        .sorted(Comparator.comparing(AttendanceRecordResponse::date,
            Comparator.nullsLast(Comparator.reverseOrder())))
        .toList();
  }

  /** Nota lançada no Registo de Notas (testes, trabalho e exames da pauta). */
  private PortalDtos.GradeLine line(AssessmentGrade grade) {
    var sheet = grade.getSheet();
    return new PortalDtos.GradeLine(
        GradeModels.label(sheet.getModel(), grade.getComponent()),
        sheet.getCourse().getName() + " " + sheet.getAcademicYear(),
        grade.getGrade(),
        BigDecimal.valueOf(20),
        grade.isAbsent(),
        true,
        null);
  }

  private PortalDtos.GradeLine line(StudentTestGrade grade) {
    var test = grade.getTest();
    String unit = test.getModule() != null ? test.getModule().getName()
        : test.getDiscipline() != null ? test.getDiscipline().getName() : null;
    return new PortalDtos.GradeLine(test.getName(), unit, grade.getGrade(), test.getMaxGrade(),
        grade.isAbsent(), test.isCompleted(), grade.getObservations());
  }

  private PortalDtos.GradeLine line(StudentExamGrade grade) {
    var exam = grade.getExam();
    String unit = exam.getModule() != null ? exam.getModule().getName()
        : exam.getDiscipline() != null ? exam.getDiscipline().getName() : null;
    return new PortalDtos.GradeLine(exam.getName(), unit, grade.getGrade(), exam.getMaxGrade(),
        grade.isAbsent(), exam.isCompleted(), grade.getObservations());
  }

  @Transactional(readOnly = true)
  public PortalDtos.CourseOverview course(Long studentId, Long courseId) {
    StudentEnrollment enrollment = enrollmentOf(studentId, courseId);
    if (enrollment == null || enrollment.getCourse() == null) {
      return new PortalDtos.CourseOverview(null, null, null, List.of(), List.of(), List.of());
    }
    Course course = enrollment.getCourse();
    Integer duration = enrollment.getDurationMonths() != null
        ? enrollment.getDurationMonths() : course.getDurationMonths();
    List<PortalDtos.CourseModule> courseModules = modules
        .findAllByCourseIdAndActiveTrueOrderByModuleNumberAsc(course.getId()).stream()
        .map(module -> new PortalDtos.CourseModule(
            module.getId(), module.getModuleNumber(), TextNormalizer.toDisplay(module.getName())))
        .toList();
    List<PortalDtos.CourseDiscipline> courseDisciplines = disciplines
        .findAllByCourseIdOrderByDisciplineNumberAsc(course.getId()).stream()
        .filter(Discipline::isActive)
        .map(discipline -> new PortalDtos.CourseDiscipline(
            discipline.getId(), discipline.getDisciplineNumber(),
            TextNormalizer.toDisplay(discipline.getName())))
        .toList();
    return new PortalDtos.CourseOverview(
        course.getId(),
        TextNormalizer.toDisplay(course.getName()),
        duration,
        courseModules,
        courseDisciplines,
        courseTeachers(course.getId()));
  }

  /** Nomes dos professores activos associados ao curso (apenas nomes, sem outros dados). */
  private List<String> courseTeachers(Long courseId) {
    return staffAssignments.findAllByCourseIdAndActiveTrue(courseId).stream()
        .map(StaffCourseAssignment::getStaffMember)
        .filter(StaffMember::isActive)
        .filter(member -> "teachers".equals(member.getStaffType()))
        .map(member -> Stream.of(member.getFirstName(), member.getSurname())
            .filter(value -> value != null && !value.isBlank()).map(String::trim)
            .collect(Collectors.joining(" ")))
        .filter(value -> !value.isEmpty())
        .distinct()
        .sorted(String.CASE_INSENSITIVE_ORDER)
        .toList();
  }

  @Transactional(readOnly = true)
  public PortalDtos.ModuleDetail moduleDetail(Long studentId, Long moduleId) {
    student(studentId);
    Module module = modules.findById(moduleId)
        .filter(Module::isActive)
        .filter(item -> enrollments.existsByStudentIdAndCourseId(
            studentId, item.getCourse().getId()))
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "O módulo não foi encontrado"));
    return new PortalDtos.ModuleDetail(
        module.getId(),
        module.getModuleNumber(),
        TextNormalizer.toDisplay(module.getName()),
        TextNormalizer.toDisplay(module.getCourse().getName()),
        module.getDetails());
  }

  @Transactional(readOnly = true)
  public PortalDtos.OnlineClasses onlineClasses(Long studentId, Long courseId) {
    StudentEnrollment enrollment = enrollmentOf(studentId, courseId);
    if (enrollment == null || enrollment.getCourse() == null) {
      return new PortalDtos.OnlineClasses(null, List.of());
    }
    Course course = enrollment.getCourse();
    List<OnlineLesson> lessons = onlineLessons.findAllByCourseIdOrderByStartAtAsc(course.getId());
    Map<Long, List<PortalDtos.OnlineMaterialLine>> materialsByLesson = lessons.isEmpty()
        ? Map.of()
        : onlineMaterials.findAllByLessonIdIn(lessons.stream().map(OnlineLesson::getId).toList())
            .stream()
            .sorted(Comparator.comparing(OnlineMaterial::getCreatedAt,
                Comparator.nullsLast(Comparator.naturalOrder())))
            .collect(Collectors.groupingBy(OnlineMaterial::getLessonId,
                Collectors.mapping(material -> new PortalDtos.OnlineMaterialLine(
                    material.getId(), material.getTitle(), material.getType(),
                    material.getUrl(), material.getDescription()), Collectors.toList())));
    return new PortalDtos.OnlineClasses(
        TextNormalizer.toDisplay(course.getName()),
        lessons.stream()
            .map(lesson -> new PortalDtos.OnlineLessonLine(
                lesson.getId(),
                lesson.getTitle(),
                lesson.getDescription(),
                lesson.getStartAt(),
                lesson.getEndAt(),
                lesson.getPlatform(),
                lesson.getMeetingUrl(),
                lesson.getMeetingPassword(),
                lesson.getRecurrence(),
                materialsByLesson.getOrDefault(lesson.getId(), List.of())))
            .toList());
  }

  @Transactional(readOnly = true)
  public List<StudentRequestDtos.TypeResponse> requestTypes() {
    return requestSettings.listTypes();
  }

  @Transactional
  public StudentRequestDtos.Response createRequest(
      Long studentId, StudentRequestDtos.Request request, List<MultipartFile> files) {
    StudentEnrollment enrollment =
        enrollmentOf(studentId, request == null ? null : request.courseId());
    if (enrollment == null || enrollment.getCourse() == null) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Não tem nenhum curso inscrito");
    }
    return requests.create(
        new StudentRequestDtos.Request(
            studentId,
            enrollment.getCourse().getId(),
            request == null ? null : request.typeId(),
            request == null ? null : request.description()),
        files);
  }

  public StudentRequestService.AttachmentFile requestAttachment(Long studentId, Long attachmentId) {
    return requests.getAttachment(attachmentId, studentId);
  }

  @Transactional
  public PortalDtos.Notifications notifications(Long studentId) {
    List<NotificationEntry> entries = new ArrayList<>();

    PortalDtos.Profile profile = profile(studentId);
    if (profile.courseName() != null && profile.enrollmentDate() != null) {
      addNotification(entries, "enrollment:" + studentId, "ENROLLMENT", "Inscrição registada",
          joinParts(profile.courseName(), profile.levelName(), profile.modalityName()),
          "paid", atStartOfDay(profile.enrollmentDate()));
    }

    PortalDtos.Payments payments = payments(studentId);
    for (PortalDtos.PaymentLine payment : payments.history()) {
      if (payment.date() == null) {
        continue;
      }
      addNotification(entries,
          "payment:" + Math.abs(Objects.hash(
              payment.reference(), payment.description(), payment.date(), payment.amount())),
          "PAYMENT", "Pagamento recebido",
          joinParts(payment.description(), moneyText(payment.amount()), payment.method()),
          "paid", atStartOfDay(payment.date()));
    }
    for (PortalDtos.Charge charge : payments.charges()) {
      if (!charge.overdue() || charge.dueDate() == null) {
        continue;
      }
      addNotification(entries, "overdue:" + charge.id(), "PAYMENT", "Pagamento em atraso",
          joinParts(charge.description(), charge.periodLabel(),
              "em dívida " + moneyText(charge.balance())),
          "rejected", atStartOfDay(charge.dueDate()));
    }
    for (MobileMoneyDtos.TransactionResponse item : payments.mobileMoney()) {
      Instant at = item.completedAt() != null ? item.completedAt() : item.createdAt();
      addNotification(entries, "mobile:" + item.id() + ":" + item.status(), "PAYMENT",
          "Pagamento móvel — " + item.statusLabel(),
          joinParts(item.description(), moneyText(item.amount()), item.walletLabel()),
          item.statusTone(), at);
    }

    Set<String> requestMessages = new java.util.HashSet<>();
    var requestDefaults = requestSettings.currentSettings();
    for (StudentRequestDtos.Response request : requestsOf(studentId).items()) {
      String configured = switch (request.status()) {
        case "APPROVED" -> requestDefaults.getApproveMessage();
        case "REJECTED" -> requestDefaults.getRejectMessage();
        case "COMPLETED" -> requestDefaults.getCompleteMessage();
        default -> null;
      };
      String statusMessage = RichText.toPlainText(
          request.statusMessage() != null ? request.statusMessage() : configured, false).trim();
      if (!statusMessage.isEmpty()) {
        requestMessages.add(statusMessage);
      }
      addNotification(entries, "request:" + request.id() + ":" + request.status(), "REQUEST",
          "Pedido " + request.requestNumber() + " — " + request.statusLabel(),
          joinParts(request.typeName(), statusMessage,
              "REJECTED".equals(request.status()) && request.notes() != null
                  ? "Motivo: " + request.notes() : null),
          request.statusTone(),
          request.statusAt() != null ? request.statusAt() : atStartOfDay(request.requestDate()));
    }

    PortalDtos.Academics academics = academics(studentId);
    for (var registration : academics.testRegistrations()) {
      addNotification(entries, "test-registration:" + registration.id(), "ACADEMIC",
          "Inscrição em teste",
          joinParts(registration.testType(), feeText(registration.amount())),
          "neutral", atStartOfDay(registration.registrationDate()));
    }
    for (var registration : academics.examRegistrations()) {
      addNotification(entries, "exam-registration:" + registration.id(), "ACADEMIC",
          "Inscrição em exame",
          joinParts(registration.examType(), feeText(registration.amount())),
          "neutral", atStartOfDay(registration.registrationDate()));
    }

    ownAttendance(studentId).stream()
        .filter(row -> "ABSENT".equals(row.status()))
        .limit(30)
        .forEach(row -> addNotification(entries,
            "attendance:" + row.id() + ":" + row.justification(),
            "ATTENDANCE",
            switch (String.valueOf(row.justification())) {
              case "JUSTIFIED" -> "Falta justificada";
              case "PAYMENT_PENDING" -> "Justificação por pagar";
              default -> "Falta registada";
            },
            joinParts(row.courseName(), row.teacherName()),
            "JUSTIFIED".equals(row.justification()) || "PAYMENT_PENDING".equals(row.justification())
                ? "pending" : "rejected",
            atStartOfDay(row.date())));

    for (PautaBlockNotice notice : pautaNotices.findAllByStudentIdOrderByIdDesc(studentId)) {
      addNotification(entries, "pauta-blocked:" + notice.getId(), "ACADEMIC",
          "Pauta não gerada", notice.getMessage(), "rejected", notice.getCreatedAt());
    }

    PortalDtos.Attendance attendance = attendance(studentId);
    List<AttendanceNotification> excessNotices =
        attendanceNotifications.findAllByStudentIdInOrderByIdDesc(List.of(studentId));
    for (AttendanceNotification notice : excessNotices) {
      addNotification(entries, "absence-excess:" + notice.getId(), "ATTENDANCE",
          "Excesso de faltas",
          joinParts(RichText.toPlainText(notice.getMessage(), false), notice.getAbsences() + " faltas"),
          "rejected", notice.getCreatedAt());
    }
    if (attendance.exceeded() && excessNotices.isEmpty()) {
      Instant lastAbsence = attendance.records().stream()
          .filter(row -> "ABSENT".equals(row.status()))
          .map(AttendanceRecordResponse::date)
          .filter(Objects::nonNull)
          .max(Comparator.naturalOrder())
          .map(PortalService::atStartOfDay)
          .orElse(Instant.now());
      addNotification(entries, "absence-excess:live", "ATTENDANCE", "Excesso de faltas",
          joinParts(attendance.warning(),
              attendance.unjustified() + " faltas injustificadas (limite " + attendance.maxAbsences() + ")"),
          "rejected", lastAbsence);
    }

    PortalDtos.Services services = services(studentId);
    for (var order : services.uniforms()) {
      LocalDate date = order.delivered() && order.deliveryDate() != null
          ? order.deliveryDate() : order.orderDate();
      addNotification(entries, "uniform:" + order.id() + ":" + order.delivered(), "SERVICE",
          order.delivered() ? "Farda entregue" : "Pedido de farda registado",
          joinParts(order.size(), moneyText(order.amount()), order.paid() ? "pago" : "por pagar"),
          order.delivered() ? "paid" : "pending", atStartOfDay(date));
    }
    for (var registration : services.graduations()) {
      LocalDate date = registration.graduated() && registration.graduationDate() != null
          ? registration.graduationDate() : registration.registrationDate();
      addNotification(entries,
          "graduation:" + registration.id() + ":" + registration.graduated(), "SERVICE",
          registration.graduated() ? "Graduação concluída" : "Inscrição na graduação",
          joinParts(registration.courseName(), moneyText(registration.amount())),
          registration.graduated() ? "paid" : "pending", atStartOfDay(date));
    }
    for (var registration : services.suspensions()) {
      addNotification(entries,
          "suspension:" + registration.id() + ":" + registration.suspended(), "SERVICE",
          registration.suspended() ? "Suspensão registada" : "Pedido de suspensão",
          joinParts(registration.courseName(), moneyText(registration.amount())),
          registration.suspended() ? "rejected" : "pending",
          atStartOfDay(registration.suspensionDate()));
    }

    for (NotificationMessage message
        : notificationMessages.findAllByStudentIdOrderByCreatedAtDescIdDesc(studentId)) {
      if (!"SENT".equals(message.getStatus())) {
        continue;
      }
      String plain = RichText.toPlainText(message.getMessage(), false).trim();
      if (requestMessages.contains(plain)) {
        continue;
      }
      addNotification(entries, "message:" + message.getId(), "MESSAGE",
          "WHATSAPP".equals(message.getChannel()) ? "Mensagem por WhatsApp" : "Mensagem por SMS",
          plain, "neutral", message.getCreatedAt());
    }

    for (PortalDtos.Achievement item : achievements(studentId).items()) {
      String kind = item.declaration() ? "Declaração" : "Certificado";
      addNotification(entries, "achievement:" + item.id(), "ACHIEVEMENT",
          kind + " disponível",
          "O(A) seu(sua) " + item.modelName()
              + " encontra-se disponível, dirija-se ou contacte a secretaria para mais detalhes.",
          "paid", item.printedAt());
    }

    return new PortalDtos.Notifications(entries.stream()
        .sorted(Comparator.comparing(NotificationEntry::at).reversed())
        .limit(150)
        .map(NotificationEntry::line)
        .toList());
  }

  private record NotificationEntry(Instant at, PortalDtos.NotificationLine line) {}

  private static void addNotification(
      List<NotificationEntry> entries, String id, String category, String title,
      String message, String tone, Instant at) {
    if (at == null) {
      return;
    }
    entries.add(new NotificationEntry(at, new PortalDtos.NotificationLine(
        id, category, title, message, tone,
        at.atZone(java.time.ZoneId.systemDefault()).toLocalDate())));
  }

  private static Instant atStartOfDay(LocalDate date) {
    return date == null ? null : date.atStartOfDay(java.time.ZoneId.systemDefault()).toInstant();
  }

  private static String feeText(java.math.BigDecimal amount) {
    return amount != null && amount.signum() <= 0 ? "Sem taxa de cobrança" : moneyText(amount);
  }

  private static String moneyText(BigDecimal amount) {
    return amount == null ? null : String.format(PT, "%,.2f MZN", amount);
  }

  private static String joinParts(String... parts) {
    return Stream.of(parts)
        .filter(part -> part != null && !part.isBlank())
        .map(String::trim)
        .collect(Collectors.joining(" · "));
  }

  @Transactional(readOnly = true)
  public PortalDtos.CourseOverview course(Long studentId) {
    return course(studentId, null);
  }

  @Transactional(readOnly = true)
  public PortalDtos.OnlineClasses onlineClasses(Long studentId) {
    return onlineClasses(studentId, null);
  }

  /** Cursos em que o estudante está inscrito (um por curso, o mais recente primeiro). */
  @Transactional(readOnly = true)
  public List<PortalDtos.EnrolledCourse> enrolledCourses(Long studentId) {
    student(studentId);
    Map<Long, StudentEnrollment> byCourse = new LinkedHashMap<>();
    for (StudentEnrollment item : enrollments.findAllByStudentIdOrderByCreatedAtDescIdDesc(studentId)) {
      if (item.getCourse() != null) {
        byCourse.putIfAbsent(item.getCourse().getId(), item);
      }
    }
    return byCourse.values().stream().map(item -> {
      Integer duration = item.getDurationMonths() != null
          ? item.getDurationMonths() : item.getCourse().getDurationMonths();
      LocalDate date = item.getEnrollmentDate() != null ? item.getEnrollmentDate()
          : item.getCreatedAt() == null ? null
          : item.getCreatedAt().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
      return new PortalDtos.EnrolledCourse(
          item.getCourse().getId(), item.getCourseName(), item.getCategoryName(),
          item.getLevelName(), item.getModalityName(), date, duration);
    }).toList();
  }

  /** Certificados e declarações impressos: o estudante pode levantá-los na secretaria. */
  @Transactional(readOnly = true)
  public PortalDtos.Achievements achievements(Long studentId) {
    student(studentId);
    return new PortalDtos.Achievements(certificates.printedFor(studentId).stream()
        .map(item -> new PortalDtos.Achievement(
            item.id(), CertificateService.isDeclarationModel(item.modelCode()), item.number(),
            item.modelName(), item.courseName(), item.printedAt(), item.deliveredAt()))
        .toList());
  }

  /** Inscrição no curso pedido (se o estudante estiver inscrito nele); sem curso, a mais recente. */
  private StudentEnrollment enrollmentOf(Long studentId, Long courseId) {
    if (courseId == null) {
      return lastEnrollment(studentId);
    }
    student(studentId);
    return enrollments.findAllByStudentIdOrderByCreatedAtDescIdDesc(studentId).stream()
        .filter(item -> item.getCourse() != null && courseId.equals(item.getCourse().getId()))
        .findFirst().orElse(null);
  }

  private StudentEnrollment lastEnrollment(Long studentId) {
    student(studentId);
    return enrollments.findFirstByStudentIdOrderByCreatedAtDescIdDesc(studentId).orElse(null);
  }

  private Student student(Long id) {
    return students.findById(id).orElseThrow(() -> new ResponseStatusException(
        HttpStatus.NOT_FOUND, "O estudante não foi encontrado"));
  }

  private static String name(Student student) {
    return Stream.of(student.getFirstName(), student.getSurname())
        .filter(value -> value != null && !value.isBlank()).map(String::trim)
        .collect(Collectors.joining(" "));
  }

  private static BigDecimal money(BigDecimal value) {
    return Objects.requireNonNullElse(value, BigDecimal.ZERO);
  }

  private static <T> BigDecimal sum(List<T> items, java.util.function.Function<T, BigDecimal> getter) {
    return items.stream().map(getter).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
  }
}
