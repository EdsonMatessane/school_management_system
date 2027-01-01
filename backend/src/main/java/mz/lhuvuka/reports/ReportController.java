package mz.lhuvuka.reports;

import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.*;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.certificates.*;
import mz.lhuvuka.common.StudentCodes;
import mz.lhuvuka.expenses.*;
import mz.lhuvuka.finance.*;
import mz.lhuvuka.graduations.*;
import mz.lhuvuka.requests.*;
import mz.lhuvuka.settings.*;
import mz.lhuvuka.staff.*;
import mz.lhuvuka.students.*;
import mz.lhuvuka.suspensions.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Relatórios mensais (year + month) e anuais (só year). */
@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportController {
  private final StudentRepository students;
  private final StudentEnrollmentRepository enrollments;
  private final StudentFeeChargeRepository charges;
  private final StudentFeePaymentRepository payments;
  private final CertificateRepository certificates;
  private final CertificateService certificateService;
  private final GraduateRepository graduates;
  private final GraduationRegistrationRepository graduations;
  private final SuspensionRegistrationService suspensions;
  private final StudentRequestService requests;
  private final StudentFeeService fees;
  private final FinanceService finance;
  private final StaffService staffService;
  private final StaffRepository staff;
  private final ExpenseRepository expenses;
  private final ExtraReports extras;
  private final SuspensionRegistrationRepository suspensionRecords;
  private final SystemSettingsRepository settings;

  public record Column(String key, String label) {}
  public record Report(List<Column> columns, List<Map<String, String>> rows, String total) {
    Report(List<Column> columns, List<Map<String, String>> rows) {
      this(columns, rows, null);
    }
  }
  private record Col<T>(String label, Function<T, Object> value) {}
  private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

  @GetMapping("/{type}")
  @Transactional
  public Report report(@PathVariable String type, @RequestParam int year,
      @RequestParam(required = false) Integer month) {
    ZoneId zone = ZoneId.of(settings.findById(1L).orElseGet(SystemSettings::new).getTimeZone());
    Predicate<LocalDate> in = date -> date != null && date.getYear() == year
        && (month == null || date.getMonthValue() == month);
    Function<Instant, LocalDate> day = value -> value == null ? null : value.atZone(zone).toLocalDate();

    List<StudentEnrollment> all = enrollments.findAll();
    Map<Long, List<StudentEnrollment>> byStudent = new HashMap<>();
    all.forEach(e -> byStudent.computeIfAbsent(e.getStudent().getId(), k -> new ArrayList<>()).add(e));

    return switch (type) {
      case "students-new", "students-inactive" -> {
        List<Row> items = new ArrayList<>();
        students.findAll().stream()
            .filter(s -> type.equals("students-new") ? in.test(day.apply(s.getCreatedAt())) : !s.isActive())
            .forEach(s -> byStudent.getOrDefault(s.getId(), Collections.singletonList(null))
                .forEach(e -> items.add(new Row(s, e))));
        yield full(items, day, type.equals("students-new"));
      }
      case "enrollments" -> full(all.stream().filter(e -> in.test(enrolledOn(e, day)))
          .map(e -> new Row(e.getStudent(), e)).toList(), day, true);
      case "monthly-pending", "monthly-overdue", "monthly-paid", "fees-pending", "fees-overdue",
          "fees-paid", "debts-all" -> charges(type, in, year, month, all);
      case "graduates", "certificates-missing" -> {
        Set<Long> with = new HashSet<>();
        certificates.findAll().stream().filter(c -> "Certificado".equals(kind(c.getModelCode())))
            .forEach(c -> with.add(c.getStudentId()));
        yield table(graduates.findAll().stream().filter(g -> in.test(g.getGraduationDate())
            && (type.equals("graduates") || !with.contains(g.getStudent().getId()))).toList(),
            join(study((Graduate g) -> g.getStudent(), g -> find(byStudent, g.getStudent(), g.getCourse().getId()),
                g -> g.getCourse().getName()),
                List.of(new Col<Graduate>("Telefone", g -> g.getStudent().getPhone()),
                    new Col<Graduate>("Data de conclusão", g -> g.getGraduationDate()))));
      }
      case "certificates", "honor-diplomas", "declarations" -> {
        String wanted = type.equals("certificates") ? "Certificado"
            : type.equals("declarations") ? "Declaração" : "Diploma de Honra";
        yield table(certificateService.list().stream()
            .filter(c -> wanted.equals(kind(c.modelCode())) && in.test(day.apply(c.createdAt()))).toList(), List.of(
            new Col<CertificateDtos.Response>("Número", c -> c.number()),
            new Col<>("Código do Estudante", c -> c.studentCode()),
            new Col<>("Nome", c -> c.studentName()),
            new Col<>("Curso", c -> c.courseName()),
            new Col<>("Categoria", c -> c.categoryName()),
            new Col<>("Nível", c -> c.levelName()),
            new Col<>("Modalidade", c -> c.modalityName()),
            new Col<>("Média final", c -> c.finalAverage()),
            new Col<>("Emitido em", c -> day.apply(c.createdAt())),
            new Col<>("Impresso em", c -> day.apply(c.printedAt())),
            new Col<>("Entregue em", c -> day.apply(c.deliveredAt()))));
      }
      case "graduation-registrations" -> table(graduations.findAll().stream()
          .filter(g -> in.test(day.apply(g.getCreatedAt()))).toList(),
          join(study((GraduationRegistration g) -> g.getStudent(),
              g -> find(byStudent, g.getStudent(), g.getCourse().getId()), g -> g.getCourse().getName()),
              List.of(new Col<GraduationRegistration>("Convidados", g -> g.getGuests()),
                  new Col<GraduationRegistration>("Valor", g -> g.getAmount()),
                  new Col<GraduationRegistration>("Pago", g -> g.isPaid() ? "Sim" : "Não"),
                  new Col<GraduationRegistration>("Formado", g -> g.isGraduated() ? "Sim" : "Não"))));
      case "suspensions" -> table(suspensions.list().stream()
          .filter(s -> in.test(s.suspensionDate())).toList(), List.of(
          new Col<SuspensionRegistrationResponse>("Código do Estudante", s -> s.studentCode()),
          new Col<>("Nome", s -> s.studentName()),
          new Col<>("Curso", s -> s.courseName()),
          new Col<>("Categoria", s -> s.categoryName()),
          new Col<>("Nível", s -> s.levelName()),
          new Col<>("Modalidade", s -> s.modalityName()),
          new Col<>("Duração", s -> months(s.durationMonths())),
          new Col<>("Taxa de Trancamento", s -> s.amount()),
          new Col<>("Data de Trancamento", s -> s.suspensionDate()),
          new Col<>("Estado", s -> label(s.status()))));
      case "requests" -> table(requests.list().stream()
          .filter(r -> in.test(r.requestDate())).toList(), List.of(
          new Col<StudentRequestDtos.Response>("N.º de Pedido", r -> r.requestNumber()),
          new Col<>("Código do Estudante", r -> r.studentCode()),
          new Col<>("Nome", r -> r.studentName()),
          new Col<>("Curso", r -> r.courseName()),
          new Col<>("Categoria", r -> r.categoryName()),
          new Col<>("Nível", r -> r.levelName()),
          new Col<>("Modalidade", r -> r.modalityName()),
          new Col<>("Tipo de Pedido", r -> r.typeName()),
          new Col<>("Descrição", r -> plain(r.description())),
          new Col<>("Anexos", r -> r.attachments().stream().map(f -> f.fileName())
              .collect(java.util.stream.Collectors.joining(", "))),
          new Col<>("Data de Pedido", r -> r.requestDate()),
          new Col<>("Estado", r -> r.statusLabel())));
      case "salaries" -> {
        List<SalaryPaymentResponse> paid = finance.listPayments(null).stream()
            .filter(s -> in.test(s.month())).toList();
        yield withTotal(table(paid, List.of(
          new Col<SalaryPaymentResponse>("Mês", s -> s.month()),
          new Col<>("Código do Funcionário", s -> s.staffCode()),
          new Col<>("Nome", s -> s.staffName()),
          new Col<>("Telefone", s -> s.phone()),
          new Col<>("BI", s -> s.biNumber()),
          new Col<>("NUIT", s -> s.nuit()),
          new Col<>("Cargo", s -> s.positionName()),
          new Col<>("Tipo de Salário", s -> s.salaryTypeName()),
          new Col<>("Salário", s -> s.salary()),
          new Col<>("Tipo de Bónus", s -> s.bonusTypeName()),
          new Col<>("Bónus", s -> s.bonus()),
          new Col<>("Saldo Descontado", s -> s.discountedBalance()),
          new Col<>("Banco", s -> s.bankName()),
          new Col<>("Conta", s -> s.account()),
          new Col<>("NIB", s -> s.nib()),
          new Col<>("Observação", s -> plain(s.observation())),
          new Col<>("Data/Hora de Processamento", s -> s.processedAt()),
          new Col<>("Confirmação do Recebimento", s -> s.confirmedAt() == null ? "Por confirmar"
              : text(s.confirmedAt()) + " - " + text(s.confirmedByName())),
          new Col<>("Estado", s -> label(s.status())))), paid.stream().map(s -> s.paidAmount()));
      }
      case "staff-new", "staff-all" -> {
        List<StaffResponse> items = Stream.of("hr", "teachers", "other", "secretary")
            .flatMap(group -> staffService.list(group).stream())
            .filter(r -> type.equals("staff-all") || in.test(day.apply(r.createdAt()))).toList();
        yield table(items, List.of(
            new Col<StaffResponse>("Código do Funcionário", r -> r.staffCode()),
            new Col<>("Nome", r -> r.firstName() + " " + r.surname()),
            new Col<>("Nome do Pai", r -> r.fatherName()),
            new Col<>("Nome da Mãe", r -> r.motherName()),
            new Col<>("Género", r -> r.gender()),
            new Col<>("Data de Nascimento", r -> r.birthDate()),
            new Col<>("Cargo", r -> r.positionName()),
            new Col<>("Tipo de Documento", r -> r.documentTypeName()),
            new Col<>("Número do Documento", r -> r.biNumber()),
            new Col<>("Data de Emissão", r -> r.issueDate()),
            new Col<>("Data de Validade", r -> r.expiryDate()),
            new Col<>("NUIT", r -> r.nuit()),
            new Col<>("País", r -> r.country()),
            new Col<>("Naturalidade", r -> Stream.of(r.birthDistrict(), r.birthProvince())
                .filter(v -> v != null && !v.isBlank()).collect(java.util.stream.Collectors.joining(", "))),
            new Col<>("Província", r -> r.addressProvince()),
            new Col<>("Distrito", r -> r.addressDistrict()),
            new Col<>("Endereço", r -> r.address()),
            new Col<>("Telefone", r -> r.phone()),
            new Col<>("WhatsApp", r -> r.whatsappNumber()),
            new Col<>("SMS", r -> r.smsNumber()),
            new Col<>("Email", r -> r.email()),
            new Col<>("Curso de Formação", r -> r.trainingCourse()),
            new Col<>("Instituição", r -> r.institution()),
            new Col<>("Ano de Ingresso", r -> r.entryYear()),
            new Col<>("Ano de Término", r -> r.completionYear()),
            new Col<>("Formação em Progresso", r -> r.trainingInProgress() ? "Sim" : "Não"),
            new Col<>("Data de Registo", r -> day.apply(r.createdAt()))));
      }
      case "students-all" -> {
        List<Row> items = new ArrayList<>();
        students.findAll().forEach(st -> byStudent.getOrDefault(st.getId(), Collections.singletonList(null))
            .forEach(e -> items.add(new Row(st, e))));
        Set<Long> suspended = new HashSet<>();
        suspensionRecords.findAll().stream().filter(r -> r.isSuspended())
            .forEach(r -> suspended.add(r.getStudent().getId()));
        Set<String> concluded = new HashSet<>();
        graduates.findAll().forEach(g -> concluded.add(g.getStudent().getId() + ":" + g.getCourse().getId()));
        yield full(items, day, true, List.of(new Col<Row>("Estado", r -> {
          if (r.enrollment() != null && r.enrollment().getCourse() != null
              && concluded.contains(r.student().getId() + ":" + r.enrollment().getCourse().getId())) return "Concluído";
          if (suspended.contains(r.student().getId())) return "Trancado";
          return r.student().isActive() ? "Activo" : "Inactivo";
        })));
      }
      case "expenses" -> {
        List<Expense> spent = expenses.findAll().stream().filter(e -> in.test(e.getServiceDate())).toList();
        yield withTotal(table(spent, List.of(
          new Col<Expense>("Nome", e -> e.getName()),
          new Col<>("Tipo de Despesa", e -> e.getExpenseType() == null ? null : e.getExpenseType().getName()),
          new Col<>("Tipo de Serviço", e -> e.getServiceType() == null ? null : e.getServiceType().getName()),
          new Col<>("Valor", e -> e.getRequestedAmount()),
          new Col<>("Descrição", e -> plain(e.getDescription())),
          new Col<>("Especificação", e -> plain(e.getSpecification())),
          new Col<>("Data do Serviço", e -> e.getServiceDate()),
          new Col<>("Estado", e -> label(e.getStatus())))), spent.stream().map(e -> e.getRequestedAmount()));
      }
      default -> extras.build(type, in, day);
    };
  }

  private record Row(Student student, StudentEnrollment enrollment) {}

  private static Report withTotal(Report report, Stream<BigDecimal> amounts) {
    BigDecimal total = amounts.filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
    return new Report(report.columns(), report.rows(), String.format(Locale.US, "%,.2f MZN", total));
  }

  private Report full(List<Row> items, Function<Instant, LocalDate> day, boolean withFees) {
    return full(items, day, withFees, List.of());
  }

  private Report full(List<Row> items, Function<Instant, LocalDate> day, boolean withFees, List<Col<Row>> extra) {
    List<Col<Row>> cols = new ArrayList<>(List.of(
        new Col<Row>("Código do Estudante", r -> code(r.student())),
        new Col<>("Nome", r -> name(r.student())),
        new Col<>("Nome do Pai", r -> r.student().getFatherName()),
        new Col<>("Nome da Mãe", r -> r.student().getMotherName()),
        new Col<>("Género", r -> r.student().getGender()),
        new Col<>("Data de Nascimento", r -> r.student().getBirthDate()),
        new Col<>("Número de BI", r -> r.student().getBiNumber()),
        new Col<>("Data de Emissão", r -> r.student().getIssueDate()),
        new Col<>("Data de Validade", r -> r.student().getExpiryDate()),
        new Col<>("NUIT", r -> r.student().getNuit()),
        new Col<>("País", r -> r.student().getCountry()),
        new Col<>("Naturalidade", r -> Stream.of(r.student().getBirthDistrict(), r.student().getBirthProvince())
            .filter(v -> v != null && !v.isBlank()).collect(java.util.stream.Collectors.joining(", "))),
        new Col<>("Província", r -> r.student().getAddressProvince()),
        new Col<>("Distrito", r -> r.student().getAddressDistrict()),
        new Col<>("Endereço", r -> r.student().getAddress()),
        new Col<>("Telefone", r -> r.student().getPhone()),
        new Col<>("Email", r -> r.student().getEmail()),
        new Col<>("WhatsApp", r -> r.student().getWhatsappNumber()),
        new Col<>("SMS", r -> r.student().getSmsNumber()),
        new Col<>("Curso", r -> of(r, StudentEnrollment::getCourseName)),
        new Col<>("Categoria", r -> of(r, StudentEnrollment::getCategoryName)),
        new Col<>("Nível", r -> of(r, StudentEnrollment::getLevelName)),
        new Col<>("Modalidade", r -> of(r, StudentEnrollment::getModalityName)),
        new Col<>("Duração", r -> of(r, e -> months(e.getDurationMonths()))),
        new Col<>("Data de Inscrição", r -> of(r, e -> enrolledOn(e, day)))));
    if (withFees) cols.addAll(List.of(
        new Col<Row>("Mensalidade", r -> of(r, StudentEnrollment::getMonthlyFeeAmount)),
        new Col<Row>("Tipo de Mensalidade", r -> of(r, StudentEnrollment::getMonthlyFeeType)),
        new Col<Row>("Taxa de Inscrição", r -> of(r, StudentEnrollment::getEnrollmentFeeAmount)),
        new Col<Row>("Tipo de Taxa de Inscrição", r -> of(r, StudentEnrollment::getEnrollmentFeeType)),
        new Col<Row>("Tipo de Valor do Manual", r -> of(r, StudentEnrollment::getManualFeeType)),
        new Col<Row>("Valor do Manual", r -> of(r, StudentEnrollment::getManualFeeAmount))));
    cols.addAll(extra);
    return table(items, cols);
  }

  /** Pendentes e em atraso: situação actual. Pagos: data do pagamento no período. */
  private Report charges(String type, Predicate<LocalDate> in, int year, Integer month,
      List<StudentEnrollment> all) {
    LocalDate end = month == null ? LocalDate.of(year, 12, 31) : YearMonth.of(year, month).atEndOfMonth();
    Set<Long> paidInPeriod = new HashSet<>();
    payments.findAll().stream().filter(p -> in.test(p.getPaymentDate()))
        .forEach(p -> paidInPeriod.add(p.getCharge().getId()));
    Map<Long, String> monthlyTypes = new HashMap<>();
    all.forEach(e -> monthlyTypes.put(e.getId(), e.getMonthlyFeeType()));
    List<String> feeTypes = type.startsWith("monthly") ? List.of("MONTHLY")
        : type.startsWith("fees") ? List.of("ENROLLMENT", "MANUAL")
        : List.of("MONTHLY", "ENROLLMENT", "MANUAL");
    List<StudentFeeChargeResponse> items = feeTypes.stream().flatMap(t -> fees.list(t).stream()).filter(c -> {
      boolean paid = "PAID".equals(c.status());
      if (type.endsWith("paid")) return paid && paidInPeriod.contains(c.id());
      if (paid) return false;
      if (type.equals("debts-all")) return c.dueDate() == null || !c.dueDate().isAfter(end);
      return "OVERDUE".equals(c.status()) == type.endsWith("overdue");
    }).toList();
    return withTotal(table(items, List.of(
        new Col<StudentFeeChargeResponse>("Código", c -> c.studentCode()),
        new Col<>("Estudante", c -> c.studentName()),
        new Col<>("Curso", c -> c.courseName()),
        new Col<>("Categoria", c -> c.categoryName()),
        new Col<>("Nível", c -> c.levelName()),
        new Col<>("Modalidade", c -> c.modalityName()),
        new Col<>("Período", c -> c.periodLabel()),
        new Col<>(type.startsWith("monthly") ? "Tipo de Mensalidade" : "Tipo", c ->
            "MONTHLY".equals(c.feeType()) ? monthlyTypes.get(c.enrollmentId()) : c.description()),
        new Col<>("Valor", c -> c.amount()),
        new Col<>("Multa", c -> c.fineAmount()),
        new Col<>("Pago", c -> c.paidAmount()),
        new Col<>("Data limite", c -> c.dueDate()),
        new Col<>("Estado", c -> label(c.status())))),
        items.stream().map(c -> type.endsWith("paid") ? c.paidAmount() : c.balance()));
  }

  private static <T> List<Col<T>> study(Function<T, Student> student,
      Function<T, StudentEnrollment> enrollment, Function<T, String> course) {
    Function<Function<StudentEnrollment, Object>, Function<T, Object>> get =
        f -> item -> enrollment.apply(item) == null ? null : f.apply(enrollment.apply(item));
    return List.of(
        new Col<T>("Código do Estudante", i -> code(student.apply(i))),
        new Col<T>("Nome", i -> name(student.apply(i))),
        new Col<T>("Curso", i -> course.apply(i)),
        new Col<T>("Categoria", get.apply(StudentEnrollment::getCategoryName)),
        new Col<T>("Nível", get.apply(StudentEnrollment::getLevelName)),
        new Col<T>("Modalidade", get.apply(StudentEnrollment::getModalityName)),
        new Col<T>("Duração", get.apply(e -> months(e.getDurationMonths()))));
  }

  private static <T> List<Col<T>> join(List<Col<T>> first, List<Col<T>> second) {
    List<Col<T>> all = new ArrayList<>(first);
    all.addAll(second);
    return all;
  }

  private static StudentEnrollment find(Map<Long, List<StudentEnrollment>> map, Student s, Long courseId) {
    return map.getOrDefault(s.getId(), List.of()).stream()
        .filter(e -> e.getCourse() != null && e.getCourse().getId().equals(courseId))
        .findFirst().orElse(null);
  }

  private static Object of(Row row, Function<StudentEnrollment, Object> value) {
    return row.enrollment() == null ? null : value.apply(row.enrollment());
  }

  private static String code(Student s) {
    return s == null ? "—" : StudentCodes.of(s);
  }

  private static String months(Integer value) {
    return value == null ? null : value + (value == 1 ? " mês" : " meses");
  }

  private static String plain(String html) {
    return html == null ? null : html.replaceAll("<[^>]+>", " ").replace("&nbsp;", " ").replaceAll("\\s+", " ").trim();
  }

  private static String label(String status) {
    if (status == null) return null;
    return switch (status) {
      case "PAID" -> "Pago";
      case "PENDING" -> "Pendente";
      case "OVERDUE" -> "Em atraso";
      case "ADVANCED" -> "Adiantado";
      case "PROCESSED" -> "Processado";
      case "LIQUIDATED" -> "Liquidado";
      default -> status;
    };
  }

  private static <T> Report table(List<T> items, List<Col<T>> cols) {
    List<Column> columns = new ArrayList<>();
    for (int i = 0; i < cols.size(); i++) columns.add(new Column("c" + i, cols.get(i).label()));
    List<Map<String, String>> rows = items.stream().map(item -> {
      Map<String, String> row = new LinkedHashMap<>();
      for (int i = 0; i < cols.size(); i++) row.put("c" + i, text(cols.get(i).value().apply(item)));
      return row;
    }).toList();
    return new Report(columns, rows);
  }

  static String text(Object value) {
    if (value == null) return "—";
    if (value instanceof LocalDateTime time) return DATE.format(time) + String.format(" %02d:%02d", time.getHour(), time.getMinute());
    if (value instanceof LocalDate date) return DATE.format(date);
    if (value instanceof BigDecimal number) return number.setScale(2, java.math.RoundingMode.HALF_UP).toPlainString();
    return value.toString();
  }

  private static LocalDate enrolledOn(StudentEnrollment e, Function<Instant, LocalDate> day) {
    return e.getEnrollmentDate() != null ? e.getEnrollmentDate() : day.apply(e.getCreatedAt());
  }

  private static String name(Student s) {
    return s == null ? "—" : s.getFirstName() + " " + s.getSurname();
  }

  static String kind(String model) {
    if (CertificateService.HONOR_DIPLOMA.equals(model)) return "Diploma de Honra";
    return model.contains("DECLARATION") ? "Declaração" : "Certificado";
  }
}
