package mz.lhuvuka.pautas;

import mz.lhuvuka.attendances.AttendanceRecordRepository;
import mz.lhuvuka.audit.AuditContext;
import mz.lhuvuka.requests.StudentRequestNotifier;
import mz.lhuvuka.settings.InstitutionProfileService;
import mz.lhuvuka.students.StudentFeeService;
import org.springframework.beans.factory.annotation.Autowired;
import mz.lhuvuka.teacher.TeacherContext;
import mz.lhuvuka.settings.SystemDate;
import mz.lhuvuka.common.StudentCodes;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.assessments.AssessmentGrade;
import mz.lhuvuka.assessments.AssessmentGradeRepository;
import mz.lhuvuka.assessments.GradeModels;
import mz.lhuvuka.courses.Course;
import mz.lhuvuka.students.Student;
import mz.lhuvuka.students.StudentEnrollmentRepository;
import mz.lhuvuka.students.StudentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class PautaService {
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final TypeReference<Map<String, Object>> DETAILS_TYPE = new TypeReference<>() {};

  private final PautaEntryRepository entries;
  private final AssessmentGradeRepository grades;
  private final StudentRepository students;
  private final StudentEnrollmentRepository enrollments;
  private final PautaSettingsService pautaSettings;

  @Autowired(required = false)
  private StudentFeeService fees;

  @Autowired(required = false)
  private AttendanceRecordRepository attendances;

  @Autowired(required = false)
  private StudentRequestNotifier notifier;

  @Autowired(required = false)
  private PautaBlockNoticeRecorder noticeRecorder;

  @Autowired(required = false)
  private InstitutionProfileService institution;

  private record Blockers(List<String> unpaidMonthly, long unjustifiedAbsences) {
    boolean any() {
      return !unpaidMonthly.isEmpty() || unjustifiedAbsences > 0;
    }
  }

  private static boolean admin() {
    AuditContext.Actor actor = AuditContext.current();
    return actor == null || "ADMIN".equals(actor.kind());
  }

  private Blockers blockers(Student student) {
    List<String> unpaid = fees == null ? List.of() : fees.unpaidMonthly(student.getId());
    long absences = attendances == null
        ? 0 : attendances.countUnjustifiedAbsences(student.getId());
    return new Blockers(unpaid, absences);
  }

  private String blockMessage(Blockers blockers) {
    List<String> parts = new ArrayList<>();
    if (!blockers.unpaidMonthly().isEmpty()) {
      parts.add("Mensalidades: " + String.join(", ", blockers.unpaidMonthly()));
    }
    if (blockers.unjustifiedAbsences() > 0) {
      parts.add("Faltas não justificadas: " + blockers.unjustifiedAbsences());
    }
    return String.join(", ", parts);
  }

  private void notifyBlocked(Student student, Blockers blockers) {
    String name = Stream.of(student.getFirstName(), student.getSurname())
        .filter(value -> value != null && !value.isBlank())
        .collect(Collectors.joining(" "));
    String school = institution == null ? "instituição" : institution.get().name();
    String message = "Caro estudante " + name + ", a " + school
        + " informa-lhe que, a sua pauta não foi gerada devido a " + blockMessage(blockers)
        + ", após feito resolvido a sua pauta estará disponível, para mais detalhes dirija-se"
        + " à direcção.";
    deliver(student, message);
  }

  private void deliver(Student student, String message) {
    if (noticeRecorder != null) {
      try {
        noticeRecorder.record(student.getId(), message);
      } catch (RuntimeException ignored) {
      }
    }
    if (notifier != null) {
      try {
        notifier.notify(student.getId(), message);
      } catch (RuntimeException ignored) {
      }
    }
  }

  /** Dívidas (mensalidades, outras cobranças e faltas) que impedem emitir certificados; nulo se não há. */
  @Transactional
  public String debtReason(Long studentId) {
    Student student = findStudent(studentId);
    List<String> parts = new ArrayList<>();
    List<String> monthly = fees == null ? List.of() : fees.unpaidMonthly(student.getId());
    if (!monthly.isEmpty()) {
      parts.add("Mensalidades: " + String.join(", ", monthly));
    }
    List<String> others = fees == null ? List.of() : fees.unpaidCharges(student.getId());
    if (!others.isEmpty()) {
      parts.add("Outras dívidas: " + String.join(", ", others));
    }
    long absences = attendances == null
        ? 0 : attendances.countUnjustifiedAbsences(student.getId());
    if (absences > 0) {
      parts.add("Faltas não justificadas: " + absences);
    }
    return parts.isEmpty() ? null : String.join(", ", parts);
  }

  /** Avisa o estudante de que o certificado ou a declaração não foi gerado por causa de dívidas. */
  public void notifyDocumentBlocked(Long studentId, String document, String reason) {
    Student student = findStudent(studentId);
    String name = Stream.of(student.getFirstName(), student.getSurname())
        .filter(value -> value != null && !value.isBlank())
        .collect(Collectors.joining(" "));
    String school = institution == null ? "instituição" : institution.get().name();
    deliver(student, "Caro estudante " + name + ", a " + school
        + " informa-lhe que, o seu " + document + " não foi gerado devido a " + reason
        + ", após feito resolvido o mesmo estará disponível, para mais detalhes dirija-se"
        + " à direcção.");
  }

  @Transactional(readOnly = true)
  public List<PautaResponse> list(Integer year, Long courseId) {
    return list(year, courseId, null);
  }

  @Transactional(readOnly = true)
  public List<PautaResponse> list(Integer year, Long courseId, String status) {
    Long ownStaffId = TeacherContext.active() && "REJECTED".equals(status)
        ? TeacherContext.staffId() : null;
    return entries.findAllByOrderByAcademicYearDescIdDesc().stream()
        .filter(entry -> year == null || entry.getAcademicYear() == year)
        .filter(entry -> courseId == null || entry.getCourse().getId().equals(courseId))
        .filter(entry -> status == null || status.isBlank() || status.equals(entry.getStatus()))
        .filter(entry -> ownStaffId == null || ownStaffId.equals(entry.getRegisteredByStaffId()))
        .map(this::toResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public List<Integer> years() {
    List<Integer> years = new ArrayList<>(entries.findYears());
    int current = SystemDate.year();
    if (!years.contains(current)) {
      years.add(0, current);
    }
    return years;
  }

  @Transactional
  public PautaResponse preview(Long studentId, Integer year) {
    return preview(studentId, year, null);
  }

  @Transactional
  public PautaResponse preview(Long studentId, Integer year, String model) {
    return preview(studentId, year, model, null);
  }

  @Transactional
  public PautaResponse preview(Long studentId, Integer year, String model, Long courseId) {
    Student student = findStudent(studentId);
    Course course = currentCourse(student, courseId);
    return toResponse(
        null, student, course, year == null ? SystemDate.year() : year, requireModel(model),
        blockers(student));
  }

  @Transactional
  public PautaResponse create(PautaRequest request) {
    if (request == null || request.studentId() == null) {
      throw badRequest("Indique o estudante");
    }
    pautaSettings.requireLaunchPeriodOpen();
    int year = request.year() == null ? SystemDate.year() : request.year();
    Student student = findStudent(request.studentId());
    if (!student.isActive()) {
      throw badRequest("O estudante selecionado está inativo");
    }
    Course course = currentCourse(student, request.courseId());
    boolean exists = request.courseId() == null
        ? entries.existsByStudentIdAndAcademicYear(student.getId(), year)
        : entries.existsByStudentIdAndAcademicYearAndCourseId(
            student.getId(), year, course.getId());
    if (exists) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "O estudante já tem pauta lançada para " + year);
    }
    TeacherContext.requireCourse(course.getId());
    Blockers blocked = blockers(student);
    if (blocked.any()) {
      notifyBlocked(student, blocked);
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "BLOQUEADA: " + blockMessage(blocked));
    }
    PautaEntry entry = new PautaEntry();
    entry.setStudent(student);
    entry.setCourse(course);
    entry.setAcademicYear(year);
    GradeModels.Model model = requireModel(request.model());
    entry.setModel(model.code());
    entry.setStatus(admin() ? "APPROVED" : "DRAFT");
    entry.setRegisteredByStaffId(TeacherContext.staffId());
    fill(entry, model, requireComplete(student, year, model, course.getId()));
    return toResponse(entries.save(entry));
  }

  @Transactional
  public PautaResponse complete(Long id) {
    PautaEntry entry = find(id);
    TeacherContext.requireCourse(entry.getCourse().getId());
    if (!"DRAFT".equals(entry.getStatus()) && !"REJECTED".equals(entry.getStatus())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "A pauta já foi concluída");
    }
    entry.setStatus("PENDING");
    entry.setRejectionReason(null);
    entry.setRejectedAt(null);
    entry.setRejectedBy(null);
    return toResponse(entries.save(entry));
  }

  /** Só os administradores aprovam pautas. */
  @Transactional
  public PautaResponse approve(Long id) {
    AuditContext.Actor actor = AuditContext.current();
    if (actor != null && !"ADMIN".equals(actor.kind())) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Só os administradores podem aprovar pautas");
    }
    PautaEntry entry = find(id);
    if (!"PENDING".equals(entry.getStatus())) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Só as pautas pendentes podem ser aprovadas");
    }
    entry.setStatus("APPROVED");
    entry.setApprovedAt(java.time.Instant.now());
    entry.setApprovedBy(actor == null ? null : actor.code());
    return toResponse(entries.save(entry));
  }

  @Transactional
  public PautaResponse reject(Long id, PautaRejectRequest request) {
    AuditContext.Actor actor = AuditContext.current();
    if (actor != null && !"ADMIN".equals(actor.kind())) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Só os administradores podem rejeitar pautas");
    }
    String reason = request == null || request.reason() == null ? "" : request.reason().trim();
    if (reason.isEmpty()) {
      throw badRequest("Indique o motivo da rejeição");
    }
    PautaEntry entry = find(id);
    if (!"PENDING".equals(entry.getStatus())) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Só as pautas pendentes podem ser rejeitadas");
    }
    entry.setStatus("REJECTED");
    entry.setRejectionReason(reason);
    entry.setRejectedAt(java.time.Instant.now());
    entry.setRejectedBy(actor == null ? null : actor.code());
    return toResponse(entries.save(entry));
  }

  @Transactional
  public PautaResponse refresh(Long id) {
    pautaSettings.requireLaunchPeriodOpen();
    PautaEntry entry = find(id);
    Blockers blocked = blockers(entry.getStudent());
    if (blocked.any()) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "BLOQUEADA: " + blockMessage(blocked));
    }
    GradeModels.Model model = GradeModels.get(entry.getModel());
    fill(entry, model, requireComplete(
        entry.getStudent(), entry.getAcademicYear(), model, entry.getCourse().getId()));
    if ("APPROVED".equals(entry.getStatus()) && !admin()) {
      entry.setStatus("DRAFT");
    }
    return toResponse(entries.save(entry));
  }

  @Transactional
  public void delete(Long id) {
    pautaSettings.requireLaunchPeriodOpen();
    entries.delete(find(id));
  }

  private GradeModels.Model requireModel(String code) {
    String normalized = GradeModels.normalize(code);
    if (normalized == null) {
      throw badRequest("O modelo indicado é inválido");
    }
    return GradeModels.get(normalized);
  }

  private List<String> missing(Map<String, BigDecimal> values, GradeModels.Model model) {
    return model.inputCodes().stream()
        .filter(code -> !values.containsKey(code))
        .map(code -> GradeModels.label(model.code(), code))
        .toList();
  }

  private Map<String, BigDecimal> requireComplete(
      Student student, int year, GradeModels.Model model, Long courseId) {
    Map<String, BigDecimal> values = collect(student.getId(), year, model, courseId);
    List<String> missing = missing(values, model);
    if (!missing.isEmpty()) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Notas incompletas: falta " + String.join(", ", missing));
    }
    return values;
  }

  private Map<String, BigDecimal> collect(
      Long studentId, int year, GradeModels.Model model, Long courseId) {
    Map<String, BigDecimal> values = new HashMap<>();
    for (AssessmentGrade grade : grades.findAllBySheetAcademicYearAndStudentId(year, studentId)) {
      if (!model.code().equals(GradeModels.modelCode(grade.getSheet()))) {
        continue;
      }
      if (courseId != null && grade.getSheet() != null && grade.getSheet().getCourse() != null
          && !courseId.equals(grade.getSheet().getCourse().getId())) {
        continue;
      }
      values.put(
          grade.getComponent(),
          grade.isAbsent() || grade.getGrade() == null ? BigDecimal.ZERO : grade.getGrade());
    }
    return values;
  }

  private void fill(PautaEntry entry, GradeModels.Model model, Map<String, BigDecimal> values) {
    GradeModels.Evaluation evaluation = model.evaluate(values);
    entry.setResult(evaluation.result());
    if (GradeModels.STANDARD.equals(model.code())) {
      entry.setT1(values.get("T1"));
      entry.setT2(values.get("T2"));
      entry.setT3(values.get("T3"));
      entry.setT4(values.get("T4"));
      entry.setT5(values.get("T5"));
      entry.setT6(values.get("T6"));
      entry.setFrequency(evaluation.computed().get("FREQ").intValueExact());
      entry.setExam1(values.get("E1"));
      entry.setExam2(values.get("E2"));
      entry.setWork(values.get("TR"));
      entry.setFinalAverage(evaluation.finalValue().intValueExact());
      entry.setDetails(null);
      return;
    }
    entry.setT1(null);
    entry.setT2(null);
    entry.setT3(null);
    entry.setT4(null);
    entry.setT5(null);
    entry.setT6(null);
    entry.setFrequency(null);
    entry.setExam1(null);
    entry.setExam2(null);
    entry.setWork(null);
    entry.setFinalAverage(null);
    Map<String, Object> details = new LinkedHashMap<>();
    details.put("values", orderedValues(model, values));
    details.put("computed", evaluation.computed());
    details.put("observation", evaluation.observation());
    details.put("final", evaluation.finalValue());
    try {
      entry.setDetails(JSON.writeValueAsString(details));
    } catch (JsonProcessingException exception) {
      throw new IllegalStateException("Não foi possível guardar a pauta", exception);
    }
  }

  private Map<String, BigDecimal> orderedValues(
      GradeModels.Model model, Map<String, BigDecimal> values) {
    Map<String, BigDecimal> ordered = new LinkedHashMap<>();
    model.inputCodes().forEach(code -> ordered.put(code, values.get(code)));
    return ordered;
  }

  private PautaEntry find(Long id) {
    return entries.findById(id)
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "A pauta não foi encontrada"));
  }

  private Student findStudent(Long id) {
    if (id == null) {
      throw badRequest("Indique o estudante");
    }
    return students.findById(id)
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "O estudante não foi encontrado"));
  }

  private Course currentCourse(Student student, Long courseId) {
    if (courseId != null) {
      return enrollments.findAllByStudentIdOrderByCreatedAtDescIdDesc(student.getId()).stream()
          .map(enrollment -> enrollment.getCourse())
          .filter(course -> course != null && courseId.equals(course.getId()))
          .findFirst()
          .orElseThrow(() -> badRequest("O estudante não está inscrito neste curso"));
    }
    return enrollments.findFirstByStudentIdOrderByCreatedAtDescIdDesc(student.getId())
        .map(enrollment -> enrollment.getCourse())
        .orElseThrow(() -> badRequest("O estudante não tem matrícula num curso"));
  }

  private PautaResponse toResponse(PautaEntry entry) {
    GradeModels.Model model = GradeModels.get(entry.getModel());
    Map<String, BigDecimal> values = new LinkedHashMap<>();
    Map<String, BigDecimal> computed = new LinkedHashMap<>();
    String observation = null;
    BigDecimal finalValue;
    if (GradeModels.STANDARD.equals(model.code())) {
      values.put("T1", entry.getT1());
      values.put("T2", entry.getT2());
      values.put("T3", entry.getT3());
      values.put("T4", entry.getT4());
      values.put("T5", entry.getT5());
      values.put("T6", entry.getT6());
      values.put("E1", entry.getExam1());
      values.put("E2", entry.getExam2());
      values.put("TR", entry.getWork());
      computed.put("FREQ", BigDecimal.valueOf(entry.getFrequency()));
      computed.put("FINAL", BigDecimal.valueOf(entry.getFinalAverage()));
      finalValue = BigDecimal.valueOf(entry.getFinalAverage());
    } else {
      Map<String, Object> details = readDetails(entry.getDetails());
      values.putAll(decimals(details.get("values")));
      computed.putAll(decimals(details.get("computed")));
      observation = details.get("observation") == null ? null : details.get("observation").toString();
      finalValue = computed.get("FINAL");
    }
    return build(entry.getId(), entry.getStudent(), entry.getCourse(), entry.getAcademicYear(),
        model, values, computed, observation, entry.getResult(), finalValue, true, List.of(),
        entry.getStatus(), new Blockers(List.of(), 0),
        entry.getRejectionReason(), entry.getRejectedAt(), entry.getRejectedBy());
  }

  private PautaResponse toResponse(
      Long id, Student student, Course course, int year, GradeModels.Model model,
      Blockers blockers) {
    Map<String, BigDecimal> values = collect(student.getId(), year, model, course.getId());
    List<String> missing = missing(values, model);
    if (!missing.isEmpty()) {
      return build(id, student, course, year, model, values, Map.of(), null, null, null,
          false, missing, null, blockers, null, null, null);
    }
    GradeModels.Evaluation evaluation = model.evaluate(values);
    return build(id, student, course, year, model, values, evaluation.computed(),
        evaluation.observation(), evaluation.result(), evaluation.finalValue(), true, List.of(),
        null, blockers, null, null, null);
  }

  private Map<String, Object> readDetails(String json) {
    if (json == null || json.isBlank()) {
      return Map.of();
    }
    try {
      return JSON.readValue(json, DETAILS_TYPE);
    } catch (JsonProcessingException exception) {
      throw new IllegalStateException("A pauta tem dados inválidos", exception);
    }
  }

  private Map<String, BigDecimal> decimals(Object raw) {
    Map<String, BigDecimal> result = new LinkedHashMap<>();
    if (raw instanceof Map<?, ?> map) {
      map.forEach((key, value) -> result.put(
          String.valueOf(key), value == null ? null : new BigDecimal(value.toString())));
    }
    return result;
  }

  private PautaResponse build(
      Long id, Student student, Course course, int year, GradeModels.Model model,
      Map<String, BigDecimal> values, Map<String, BigDecimal> computed, String observation,
      String result, BigDecimal finalValue, boolean complete, List<String> missing,
      String status, Blockers blockers, String rejectionReason, java.time.Instant rejectedAt,
      String rejectedBy) {
    String name = Stream.of(student.getFirstName(), student.getSurname())
        .filter(value -> value != null && !value.isBlank())
        .collect(Collectors.joining(" "));
    List<PautaField> fields = model.columns().stream().map(column -> switch (column.kind()) {
      case INPUT -> new PautaField(column.code(), column.group(), column.label(), "INPUT",
          values.get(column.code()), null);
      case COMPUTED -> new PautaField(column.code(), column.group(), column.label(), "COMPUTED",
          computed.get(column.code()), null);
      case STATUS -> new PautaField(column.code(), column.group(), column.label(), "STATUS",
          null, "RESULT".equals(column.code()) ? result : observation);
    }).toList();
    boolean standard = GradeModels.STANDARD.equals(model.code());
    Integer frequency = standard && computed.get("FREQ") != null
        ? computed.get("FREQ").intValue() : null;
    Integer finalAverage = standard && finalValue != null ? finalValue.intValue() : null;
    return new PautaResponse(
        id,
        student.getId(),
        StudentCodes.of(student),
        name,
        student.getBiNumber(),
        student.getPhone(),
        course.getId(),
        course.getName(),
        course.getCategory().getId(),
        course.getCategory().getName(),
        course.getLevel().getId(),
        course.getLevel().getName(),
        course.getModality().getId(),
        course.getModality().getName(),
        year,
        standard ? values.get("T1") : null,
        standard ? values.get("T2") : null,
        standard ? values.get("T3") : null,
        standard ? values.get("T4") : null,
        standard ? values.get("T5") : null,
        standard ? values.get("T6") : null,
        frequency,
        standard ? values.get("E1") : null,
        standard ? values.get("E2") : null,
        standard ? values.get("TR") : null,
        finalAverage,
        result,
        complete,
        missing,
        model.code(),
        model.name(),
        fields,
        observation,
        finalValue,
        status,
        blockers.unpaidMonthly(),
        blockers.unjustifiedAbsences(),
        rejectionReason,
        rejectedAt,
        rejectedBy);
  }

  private ResponseStatusException badRequest(String message) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }
}
