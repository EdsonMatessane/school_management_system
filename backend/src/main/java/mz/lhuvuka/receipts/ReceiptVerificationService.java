package mz.lhuvuka.receipts;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.common.StudentCodes;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Confirma um recibo lido pelo QR code, com os valores actuais do registo. */
@Service
@RequiredArgsConstructor
public class ReceiptVerificationService {
  public record Verification(
      String number,
      String type,
      String personCode,
      String personName,
      String courseName,
      BigDecimal amount,
      BigDecimal paidAmount,
      boolean paid) {}

  /** Cada consulta devolve: person_id, course_name, amount, paid_amount. */
  private record Source(String type, boolean staff, String sql) {}

  private static final String CHARGE_PAID =
      "COALESCE((SELECT SUM(p.amount) FROM student_fee_payments p WHERE p.charge_id = c.id), 0)";

  private static Source student(String type, String table, String amount, String paid) {
    return new Source(type, false,
        "SELECT t.student_id AS person_id, c.name AS course_name, t." + amount + " AS amount, "
            + paid + " AS paid_amount FROM " + table
            + " t JOIN courses c ON c.id = t.course_id WHERE t.id = ?");
  }

  private static final String PAID_FLAG = "CASE WHEN t.paid THEN t.amount ELSE 0 END";
  private static final String JUSTIFICATION_PAID =
      "CASE WHEN t.justification_paid THEN t.justification_fee ELSE 0 END";

  private static final Map<String, Source> SOURCES = Map.ofEntries(
      Map.entry("EXAM", student("Inscrição de exame", "exam_registrations", "amount", "t.paid_amount")),
      Map.entry("TEST", student("Inscrição de teste", "test_registrations", "amount", "t.paid_amount")),
      Map.entry("UNIFORM", student("Uniforme", "uniform_orders", "amount", PAID_FLAG)),
      Map.entry("GRADUATION",
          student("Graduação", "graduation_registrations", "amount", PAID_FLAG)),
      Map.entry("SUSPENSION",
          student("Trancamento", "suspension_registrations", "amount", PAID_FLAG)),
      Map.entry("JUSTIFICATION", student("Justificação de falta", "attendance_records",
          "justification_fee", JUSTIFICATION_PAID)),
      Map.entry("STAFF_JUSTIFICATION", new Source("Justificação de falta", true,
          "SELECT t.staff_id AS person_id, NULL AS course_name, t.justification_fee AS amount, "
              + JUSTIFICATION_PAID + " AS paid_amount FROM staff_attendance_records t"
              + " WHERE t.id = ?")),
      Map.entry("SALARY", new Source("Salário", true,
          "SELECT t.staff_id AS person_id, NULL AS course_name, t.paid_amount AS amount,"
              + " t.paid_amount AS paid_amount FROM finance_salary_payments t WHERE t.id = ?")),
      Map.entry("MONTHLY", new Source("Mensalidade", false,
          "SELECT e.student_id AS person_id, e.course_name,"
              + " c.amount + COALESCE(c.fine_amount, 0) AS amount, " + CHARGE_PAID
              + " AS paid_amount FROM student_fee_charges c"
              + " JOIN student_enrollments e ON e.id = c.enrollment_id WHERE c.id = ?")),
      // Recibo de inscrição: taxa, manual e a primeira mensalidade.
      Map.entry("ENROLLMENT", new Source("Inscrição", false,
          "SELECT e.student_id AS person_id, e.course_name,"
              + " SUM(c.amount + COALESCE(c.fine_amount, 0)) AS amount,"
              + " SUM(" + CHARGE_PAID + ") AS paid_amount"
              + " FROM student_enrollments e JOIN student_fee_charges c ON c.enrollment_id = e.id"
              + " WHERE e.id = ? AND (c.fee_type <> 'MONTHLY' OR c.id = (SELECT MIN(m.id)"
              + " FROM student_fee_charges m WHERE m.enrollment_id = e.id"
              + " AND m.fee_type = 'MONTHLY')) GROUP BY e.student_id, e.course_name")));

  private final JdbcTemplate jdbc;

  @Transactional(readOnly = true)
  public Verification verify(String code) {
    List<Map<String, Object>> receipts = jdbc.queryForList(
        "SELECT kind, record_id, number FROM receipt_numbers WHERE verification_code = ?", code);
    if (receipts.isEmpty()) throw notFound();
    String kind = (String) receipts.get(0).get("kind");
    Source source = SOURCES.get(kind);
    if (source == null) throw notFound();
    List<Map<String, Object>> rows =
        jdbc.queryForList(source.sql(), receipts.get(0).get("record_id"));
    if (rows.isEmpty()) throw notFound();
    Map<String, Object> row = rows.get(0);
    Object personId = row.get("person_id");
    String[] person = source.staff() ? staff(personId) : student(personId);
    BigDecimal amount = (BigDecimal) row.get("amount");
    BigDecimal paid = (BigDecimal) row.get("paid_amount");
    return new Verification(
        ReceiptNumberService.format(kind, ((Number) receipts.get(0).get("number")).intValue()),
        source.type(),
        person[0],
        person[1],
        (String) row.get("course_name"),
        amount,
        paid,
        amount != null && paid != null && paid.compareTo(amount) >= 0);
  }

  private String[] student(Object id) {
    return jdbc.queryForObject(
        "SELECT id, student_number, student_year, created_at, first_name, surname"
            + " FROM students WHERE id = ?",
        (rs, index) -> {
          Timestamp created = rs.getTimestamp("created_at");
          Instant createdAt = created == null ? null : created.toInstant();
          return new String[] {
            StudentCodes.of(rs.getLong("id"), (Number) rs.getObject("student_number"),
                (Number) rs.getObject("student_year"), createdAt),
            fullName(rs.getString("first_name"), rs.getString("surname"))
          };
        },
        id);
  }

  private String[] staff(Object id) {
    return jdbc.queryForObject(
        "SELECT staff_type, staff_number, first_name, surname FROM staff_members WHERE id = ?",
        (rs, index) -> {
          String prefix = switch (rs.getString("staff_type")) {
            case "hr" -> "HR";
            case "teachers" -> "PROF";
            case "secretary" -> "SEC";
            default -> "STAFF";
          };
          return new String[] {
            prefix + String.format(Locale.ROOT, "%04d", rs.getInt("staff_number")),
            fullName(rs.getString("first_name"), rs.getString("surname"))
          };
        },
        id);
  }

  private static String fullName(String first, String surname) {
    return ((first == null ? "" : first) + " " + (surname == null ? "" : surname)).trim();
  }

  private static ResponseStatusException notFound() {
    return new ResponseStatusException(HttpStatus.NOT_FOUND, "O recibo não foi encontrado");
  }
}
