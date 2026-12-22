package mz.cacoin.reports;

import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.*;
import lombok.RequiredArgsConstructor;
import mz.cacoin.certificates.*;
import mz.cacoin.expenses.*;
import mz.cacoin.finance.*;
import mz.cacoin.graduations.*;
import mz.cacoin.requests.*;
import mz.cacoin.settings.*;
import mz.cacoin.staff.*;
import mz.cacoin.students.*;
import mz.cacoin.suspensions.*;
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
  private final GraduateRepository graduates;
  private final GraduationRegistrationRepository graduations;
  private final SuspensionRegistrationRepository suspensions;
  private final StudentRequestRepository requests;
  private final StaffRepository staff;
  private final SalaryPaymentRepository salaries;
  private final ExpenseRepository expenses;
  private final SystemSettingsRepository settings;

  public record Column(String key, String label) {}
  public record Report(List<Column> columns, List<Map<String, String>> rows) {}
  private record Col<T>(String label, Function<T, Object> value) {}
  private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

  @GetMapping("/{type}")
  @Transactional(readOnly = true)
  public Report report(@PathVariable String type, @RequestParam int year,
      @RequestParam(required = false) Integer month) {
    ZoneId zone = ZoneId.of(settings.findById(1L).orElseGet(SystemSettings::new).getTimeZone());
    Predicate<LocalDate> in = date -> date != null && date.getYear() == year
        && (month == null || date.getMonthValue() == month);
    Function<Instant, LocalDate> day = value -> value == null ? null : value.atZone(zone).toLocalDate();

    return switch (type) {
      case "students-new" -> students(students.findAll().stream()
          .filter(s -> in.test(day.apply(s.getCreatedAt()))).toList());
      case "students-inactive" -> students(students.findAll().stream().filter(s -> !s.isActive()).toList());
      case "enrollments" -> table(enrollments.findAll().stream()
          .filter(e -> in.test(enrolledOn(e, day))).toList(), List.of(
          new Col<StudentEnrollment>("Data", e -> enrolledOn(e, day)),
          new Col<>("Estudante", e -> name(e.getStudent())),
          new Col<>("Telefone", e -> e.getStudent().getPhone()),
          new Col<>("Curso", e -> e.getCourseName()),
          new Col<>("Categoria", e -> e.getCategoryName()),
          new Col<>("Nível", e -> e.getLevelName()),
          new Col<>("Modalidade", e -> e.getModalityName())));
      case "monthly-pending", "monthly-overdue", "fees-pending", "fees-overdue", "debts-all" ->
          debts(type, in, year, month);
      case "payments" -> table(payments.findAll().stream()
          .filter(p -> in.test(p.getPaymentDate())).toList(), List.of(
          new Col<StudentFeePayment>("Data", p -> p.getPaymentDate()),
          new Col<>("Estudante", p -> name(p.getCharge().getEnrollment().getStudent())),
          new Col<>("Curso", p -> p.getCharge().getEnrollment().getCourseName()),
          new Col<>("Descrição", p -> p.getCharge().getDescription()),
          new Col<>("Método", p -> p.getMethod()),
          new Col<>("Referência", p -> p.getReference()),
          new Col<>("Valor", p -> p.getAmount())));
      case "graduates" -> graduates(graduates.findAll().stream()
          .filter(g -> in.test(g.getGraduationDate())).toList());
      case "certificates-missing" -> {
        Set<Long> with = new HashSet<>();
        certificates.findAll().stream().filter(c -> "Certificado".equals(kind(c)))
            .forEach(c -> with.add(c.getStudentId()));
        yield graduates(graduates.findAll().stream().filter(g -> in.test(g.getGraduationDate())
            && !with.contains(g.getStudent().getId())).toList());
      }
      case "certificates", "honor-diplomas", "declarations" -> {
        String wanted = type.equals("certificates") ? "Certificado"
            : type.equals("declarations") ? "Declaração" : "Diploma de Honra";
        Map<Long, Student> byId = new HashMap<>();
        students.findAll().forEach(s -> byId.put(s.getId(), s));
        yield table(certificates.findAll().stream()
            .filter(c -> wanted.equals(kind(c)) && in.test(day.apply(c.getCreatedAt()))).toList(), List.of(
            new Col<Certificate>("Número", c -> c.getCertificateNumber()),
            new Col<>("Estudante", c -> name(byId.get(c.getStudentId()))),
            new Col<>("Emitido em", c -> day.apply(c.getCreatedAt())),
            new Col<>("Impresso em", c -> day.apply(c.getPrintedAt())),
            new Col<>("Entregue em", c -> day.apply(c.getDeliveredAt()))));
      }
      case "graduation-registrations" -> table(graduations.findAll().stream()
          .filter(g -> in.test(day.apply(g.getCreatedAt()))).toList(), List.of(
          new Col<GraduationRegistration>("Estudante", g -> name(g.getStudent())),
          new Col<>("Curso", g -> g.getCourse().getName()),
          new Col<>("Convidados", g -> g.getGuests()),
          new Col<>("Valor", g -> g.getAmount()),
          new Col<>("Pago", g -> g.isPaid() ? "Sim" : "Não"),
          new Col<>("Formado", g -> g.isGraduated() ? "Sim" : "Não")));
      case "suspensions" -> table(suspensions.findAll().stream()
          .filter(s -> in.test(s.getSuspensionDate())).toList(), List.of(
          new Col<SuspensionRegistration>("Data", s -> s.getSuspensionDate()),
          new Col<>("Estudante", s -> name(s.getStudent())),
          new Col<>("Curso", s -> s.getCourse().getName()),
          new Col<>("Valor", s -> s.getAmount()),
          new Col<>("Pago", s -> s.isPaid() ? "Sim" : "Não"),
          new Col<>("Trancado", s -> s.isSuspended() ? "Sim" : "Não")));
      case "requests" -> table(requests.findAll().stream()
          .filter(r -> in.test(r.getRequestDate())).toList(), List.of(
          new Col<StudentRequest>("N.º do pedido", r -> r.getRequestNumber()),
          new Col<>("Data", r -> r.getRequestDate()),
          new Col<>("Estudante", r -> name(r.getStudent())),
          new Col<>("Tipo", r -> r.getType() == null ? null : r.getType().getName()),
          new Col<>("Estado", r -> r.getStatus())));
      case "staff-new" -> table(staff.findAll().stream()
          .filter(s -> in.test(day.apply(s.getCreatedAt()))).toList(), List.of(
          new Col<StaffMember>("N.º de funcionário", s -> s.getStaffNumber()),
          new Col<>("Nome", s -> s.getFirstName() + " " + s.getSurname()),
          new Col<>("Telefone", s -> s.getPhone()),
          new Col<>("Email", s -> s.getEmail()),
          new Col<>("Activo", s -> s.isActive() ? "Sim" : "Não")));
      case "salaries" -> table(salaries.findAll().stream()
          .filter(s -> in.test(s.getReferenceMonth())).toList(), List.of(
          new Col<SalaryPayment>("Mês", s -> s.getReferenceMonth()),
          new Col<>("Funcionário", s -> s.getStaff().getFirstName() + " " + s.getStaff().getSurname()),
          new Col<>("Salário", s -> s.getSalaryAmount()),
          new Col<>("Bónus", s -> s.getBonusAmount()),
          new Col<>("Pago", s -> s.getPaidAmount())));
      case "expenses" -> table(expenses.findAll().stream()
          .filter(e -> in.test(e.getServiceDate())).toList(), List.of(
          new Col<Expense>("Data", e -> e.getServiceDate()),
          new Col<>("Nome", e -> e.getName()),
          new Col<>("Descrição", e -> e.getDescription()),
          new Col<>("Valor", e -> e.getRequestedAmount()),
          new Col<>("Estado", e -> e.getStatus())));
      default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Relatório desconhecido");
    };
  }

  /** Dívidas com vencimento no período; "debts-all" acumula tudo até ao fim do período. */
  private Report debts(String type, Predicate<LocalDate> in, int year, Integer month) {
    LocalDate today = SystemDate.today();
    LocalDate end = month == null ? LocalDate.of(year, 12, 31) : YearMonth.of(year, month).atEndOfMonth();
    Map<Long, BigDecimal> paid = new HashMap<>();
    payments.findAll().forEach(p -> paid.merge(p.getCharge().getId(), p.getAmount(), BigDecimal::add));
    Function<StudentFeeCharge, BigDecimal> remaining =
        c -> c.getAmount().subtract(paid.getOrDefault(c.getId(), BigDecimal.ZERO));
    List<StudentFeeCharge> items = charges.findAll().stream().filter(c -> {
      if (remaining.apply(c).signum() <= 0) return false;
      LocalDate due = c.getDueDate();
      if (type.equals("debts-all")) return due == null || !due.isAfter(end);
      boolean late = due != null && due.isBefore(today);
      return in.test(due) && late == type.endsWith("overdue")
          && "MONTHLY".equals(c.getFeeType()) == type.startsWith("monthly");
    }).toList();
    return table(items, List.of(
        new Col<StudentFeeCharge>("Estudante", c -> name(c.getEnrollment().getStudent())),
        new Col<>("Telefone", c -> c.getEnrollment().getStudent().getPhone()),
        new Col<>("Curso", c -> c.getEnrollment().getCourseName()),
        new Col<>("Descrição", c -> c.getDescription()),
        new Col<>("Período", c -> c.getPeriodLabel()),
        new Col<>("Vencimento", c -> c.getDueDate()),
        new Col<>("Valor", c -> c.getAmount()),
        new Col<>("Pago", c -> paid.getOrDefault(c.getId(), BigDecimal.ZERO)),
        new Col<>("Em dívida", remaining::apply)));
  }

  private Report students(List<Student> items) {
    return table(items, List.of(
        new Col<Student>("N.º de estudante", s -> s.getStudentNumber()),
        new Col<>("Nome", s -> name(s)),
        new Col<>("Género", s -> s.getGender()),
        new Col<>("Telefone", s -> s.getPhone()),
        new Col<>("Email", s -> s.getEmail()),
        new Col<>("BI", s -> s.getBiNumber())));
  }

  private Report graduates(List<Graduate> items) {
    return table(items, List.of(
        new Col<Graduate>("Estudante", g -> name(g.getStudent())),
        new Col<>("Telefone", g -> g.getStudent().getPhone()),
        new Col<>("Curso", g -> g.getCourse().getName()),
        new Col<>("Data de conclusão", g -> g.getGraduationDate())));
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

  private static String text(Object value) {
    if (value == null) return "—";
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

  static String kind(Certificate c) {
    if (CertificateService.HONOR_DIPLOMA.equals(c.getModelCode())) return "Diploma de Honra";
    return c.getModelCode().contains("DECLARATION") ? "Declaração" : "Certificado";
  }
}
