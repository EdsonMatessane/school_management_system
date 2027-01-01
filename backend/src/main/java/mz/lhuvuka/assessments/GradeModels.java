package mz.lhuvuka.assessments;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import mz.lhuvuka.pautas.PautaRules;

/** Modelos de registo de notas e de pauta, com as colunas e os cálculos de cada folha de Excel. */
public final class GradeModels {
  public static final String STANDARD = "STANDARD";
  public static final String ADVANCED = "ADVANCED";
  public static final String PRE_INTERMEDIATE = "PRE_INTERMEDIATE";
  public static final String METHODOLOGY = "METHODOLOGY";
  public static final String MANDARIN = "MANDARIN";
  public static final String EXTERN_ENGLISH = "EXTERN_ENGLISH";
  public static final String GRH_HST = "GRH_HST";

  public static final String ADMITTED = "ADMITTED";
  public static final String EXCLUDED = "EXCLUDED";
  public static final String APPROVED = "APPROVED";
  public static final String REJECTED = "REJECTED";

  private static final BigDecimal TEN = BigDecimal.TEN;
  private static final BigDecimal TWELVE = BigDecimal.valueOf(12);
  private static final BigDecimal W15 = new BigDecimal("0.15");
  private static final BigDecimal W25 = new BigDecimal("0.25");
  private static final BigDecimal W30 = new BigDecimal("0.30");
  private static final BigDecimal W40 = new BigDecimal("0.40");
  private static final BigDecimal W60 = new BigDecimal("0.60");
  private static final BigDecimal W75 = new BigDecimal("0.75");
  private static final BigDecimal TWO = BigDecimal.valueOf(2);

  /** Tipo de coluna: entrada (nota lançada), calculada ou estado (admissão / resultado). */
  public enum Kind { INPUT, COMPUTED, STATUS }

  public record Column(String code, String group, String shortLabel, String label, Kind kind) {
    public boolean input() {
      return kind == Kind.INPUT;
    }
  }

  public record Evaluation(
      Map<String, BigDecimal> computed,
      String observation,
      String result,
      BigDecimal finalValue) {}

  @FunctionalInterface
  interface Calculator {
    Evaluation apply(Map<String, BigDecimal> values);
  }

  public record Model(String code, String name, List<Column> columns, Calculator calculator) {
    public List<Column> inputs() {
      return columns.stream().filter(Column::input).toList();
    }

    public List<String> inputCodes() {
      return inputs().stream().map(Column::code).toList();
    }

    public Evaluation evaluate(Map<String, BigDecimal> values) {
      return calculator.apply(values);
    }
  }

  private static final Map<String, Model> MODELS = new LinkedHashMap<>();

  static {
    register(standard());
    register(advanced());
    register(preIntermediate());
    register(methodology());
    register(mandarin());
    register(externEnglish());
    register(grhHst());
  }

  private GradeModels() {}

  public static List<Model> all() {
    return List.copyOf(MODELS.values());
  }

  /** Código normalizado do modelo; nulo ou vazio significa o modelo padrão, desconhecido devolve nulo. */
  public static String normalize(String code) {
    if (code == null || code.isBlank()) {
      return STANDARD;
    }
    String normalized = code.trim().toUpperCase(Locale.ROOT);
    return MODELS.containsKey(normalized) ? normalized : null;
  }

  public static Model get(String code) {
    String normalized = normalize(code);
    return MODELS.get(normalized == null ? STANDARD : normalized);
  }

  public static Model of(AssessmentSheet sheet) {
    return get(sheet == null ? null : sheet.getModel());
  }

  public static String modelCode(AssessmentSheet sheet) {
    return of(sheet).code();
  }

  /** Código da componente normalizado para o modelo, ou nulo se não existir nele. */
  public static String normalizeComponent(String modelCode, String code) {
    if (code == null) {
      return null;
    }
    String normalized = code.trim().toUpperCase(Locale.ROOT);
    return get(modelCode).inputCodes().contains(normalized) ? normalized : null;
  }

  public static String label(String modelCode, String componentCode) {
    return get(modelCode).inputs().stream()
        .filter(column -> column.code().equals(componentCode))
        .map(Column::label)
        .findFirst()
        .orElse(componentCode);
  }

  private static void register(Model model) {
    MODELS.put(model.code(), model);
  }

  // ---------------------------------------------------------------------------------------------
  // Colunas

  private static Column input(String code, String group, String shortLabel) {
    String label = group == null || group.equals(shortLabel) ? shortLabel : group + " " + shortLabel;
    return new Column(code, group, shortLabel, label, Kind.INPUT);
  }

  private static Column computed(String code, String label) {
    return new Column(code, null, label, label, Kind.COMPUTED);
  }

  private static Column status(String code, String label) {
    return new Column(code, null, label, label, Kind.STATUS);
  }

  private static List<Column> skills(String prefix, String group) {
    return List.of(
        input(prefix + "RW", group, "R-W"),
        input(prefix + "GL", group, "G-L"),
        input(prefix + "SP", group, "SP"));
  }

  private static List<Column> exam() {
    return List.of(
        input("ERD", "Exam", "Reading"),
        input("EWR", "Exam", "Writing"),
        input("EGR", "Exam", "Grammar"),
        input("ELI", "Exam", "Listening"),
        input("ESP", "Exam", "Speaking"));
  }

  // ---------------------------------------------------------------------------------------------
  // Modelos

  private static Model standard() {
    List<Column> columns = new ArrayList<>();
    for (String code : AssessmentComponents.TESTS) {
      columns.add(input(code, null, code));
    }
    columns.add(computed("FREQ", "Frequência"));
    columns.add(input("E1", null, "Exame1"));
    columns.add(input("E2", null, "Exame2"));
    columns.add(input("TR", null, "Trabalho"));
    columns.add(computed("FINAL", "Média Final"));
    columns.add(status("RESULT", "Resultado"));
    return new Model(STANDARD, "Pauta de Informática", List.copyOf(columns), values -> {
      List<BigDecimal> tests = AssessmentComponents.TESTS.stream().map(values::get).toList();
      int frequency = PautaRules.frequency(tests);
      int average = PautaRules.finalAverage(
          frequency, values.get("E1"), values.get("E2"), values.get("TR"));
      Map<String, BigDecimal> computed = new LinkedHashMap<>();
      computed.put("FREQ", BigDecimal.valueOf(frequency));
      computed.put("FINAL", BigDecimal.valueOf(average));
      return new Evaluation(
          computed, null, PautaRules.result(average), BigDecimal.valueOf(average));
    });
  }

  private static Model advanced() {
    List<Column> columns = new ArrayList<>();
    columns.addAll(skills("T1", "Test 1"));
    columns.addAll(skills("T2", "Test 2"));
    columns.add(computed("AVG", "Average (Tests)"));
    columns.add(status("OBS", "Result (Tests)"));
    columns.addAll(exam());
    columns.add(computed("EXAM", "Average (Exam)"));
    columns.add(computed("FINAL", "Final Average"));
    columns.add(status("RESULT", "Final Result"));
    return new Model(ADVANCED, "Pauta de Inglês - Níveis IV e V", List.copyOf(columns),
        values -> englishCourse(values, List.of("T1RW", "T1GL", "T1SP", "T2RW", "T2GL", "T2SP")));
  }

  private static Model preIntermediate() {
    List<Column> columns = new ArrayList<>();
    columns.addAll(skills("T1", "Test 1"));
    columns.addAll(skills("T2", "Test 2"));
    columns.addAll(skills("T3", "Test 3"));
    columns.add(computed("AVG", "Average (Tests)"));
    columns.add(status("OBS", "Result (Tests)"));
    columns.addAll(exam());
    columns.add(computed("EXAM", "Average (Exam)"));
    columns.add(computed("FINAL", "Final Average"));
    columns.add(status("RESULT", "Final Result"));
    return new Model(PRE_INTERMEDIATE, "Pauta de Inglês - Níveis I, II e III", List.copyOf(columns),
        values -> englishCourse(values, List.of(
            "T1RW", "T1GL", "T1SP", "T2RW", "T2GL", "T2SP", "T3RW", "T3GL", "T3SP")));
  }

  /** Advanced e Pre-Intermediate: média dos testes, exame (15% x4 + 40% oral) e média final. */
  private static Evaluation englishCourse(Map<String, BigDecimal> values, List<String> tests) {
    BigDecimal average = sum(values, tests).divide(BigDecimal.valueOf(tests.size()), 10,
        RoundingMode.HALF_UP);
    BigDecimal exam = englishExam(values);
    BigDecimal fin = average.multiply(W75).add(exam.multiply(W25));
    Map<String, BigDecimal> computed = new LinkedHashMap<>();
    computed.put("AVG", scale(average));
    computed.put("EXAM", scale(exam));
    computed.put("FINAL", scale(fin));
    return new Evaluation(computed, admission(average), result(fin, TEN), scale(fin));
  }

  private static BigDecimal englishExam(Map<String, BigDecimal> values) {
    return sum(values, List.of("ERD", "EWR", "EGR", "ELI")).multiply(W15)
        .add(values.get("ESP").multiply(W40));
  }

  private static Model externEnglish() {
    List<Column> columns = new ArrayList<>(exam());
    columns.add(computed("AVG", "Average"));
    columns.add(status("RESULT", "Result"));
    return new Model(EXTERN_ENGLISH, "Pauta de Inglês - Exame Externo", List.copyOf(columns), values -> {
      BigDecimal average = englishExam(values);
      Map<String, BigDecimal> computed = new LinkedHashMap<>();
      computed.put("AVG", scale(average));
      return new Evaluation(computed, null, result(average, TWELVE), scale(average));
    });
  }

  private static Model methodology() {
    List<Column> columns = List.of(
        input("T1", null, "Teste 1"),
        input("T2", null, "Teste 2"),
        input("W1", null, "Trab. 1"),
        input("W2", null, "Trab. 2"),
        computed("FREQ", "Nota Final"),
        status("OBS", "Observação"),
        input("EX", null, "Exame"),
        input("ES", null, "Estágio"),
        computed("FINAL", "Média Final"),
        status("RESULT", "Resultado"));
    return new Model(METHODOLOGY, "Pauta de Metodologias de Ensino / Educação de Infância", columns, values -> {
      BigDecimal frequency = sum(values, List.of("T1", "T2", "W1", "W2"))
          .divide(BigDecimal.valueOf(4), 10, RoundingMode.HALF_UP);
      BigDecimal fin = frequency.multiply(W75).add(values.get("EX").multiply(W25))
          .add(values.get("ES")).divide(TWO, 10, RoundingMode.HALF_UP);
      Map<String, BigDecimal> computed = new LinkedHashMap<>();
      computed.put("FREQ", scale(frequency));
      computed.put("FINAL", scale(fin));
      return new Evaluation(computed, admission(frequency), result(fin, TEN), scale(fin));
    });
  }

  private static Model mandarin() {
    List<Column> columns = List.of(
        input("T1", null, "Teste 1"),
        input("T2", null, "Teste 2"),
        input("T3", null, "Teste 3"),
        input("TO", null, "Teste Oral"),
        computed("FREQ", "Média de Frequência"),
        status("OBS", "Observação"),
        input("EW", null, "Exame Escrito"),
        input("EO", null, "Exame Oral"),
        computed("EXAM", "Média do exame"),
        computed("FINAL", "Média Final"),
        status("RESULT", "Resultado"));
    return new Model(MANDARIN, "Pauta de Mandarim", columns, values -> {
      BigDecimal frequency = values.get("T1").multiply(W25)
          .add(values.get("T2").multiply(W25))
          .add(values.get("T3").multiply(W25))
          .add(values.get("TO").multiply(W30));
      BigDecimal exam = values.get("EW").multiply(W40).add(values.get("EO").multiply(W60));
      BigDecimal fin = frequency.multiply(W75).add(exam.multiply(W25));
      Map<String, BigDecimal> computed = new LinkedHashMap<>();
      computed.put("FREQ", scale(frequency));
      computed.put("EXAM", scale(exam));
      computed.put("FINAL", scale(fin));
      return new Evaluation(computed, admission(frequency), result(fin, TEN), scale(fin));
    });
  }

  private static Model grhHst() {
    List<Column> columns = List.of(
        input("T1", null, "Teste 1"),
        input("T2", null, "Teste 2"),
        input("T3", null, "Teste 3"),
        input("TR", null, "Trab."),
        computed("FREQ", "Nota de Freq."),
        status("OBS", "Observação"),
        input("EX", null, "Exame"),
        computed("FINAL", "Média Final"),
        status("RESULT", "Resultado"));
    return new Model(GRH_HST, "Pauta de Cursos Técnico-Profissionais", columns, values -> {
      BigDecimal frequency = sum(values, List.of("T1", "T2", "T3", "TR"))
          .divide(BigDecimal.valueOf(4), 10, RoundingMode.HALF_UP);
      BigDecimal fin = frequency.multiply(W75).add(values.get("EX").multiply(W25));
      Map<String, BigDecimal> computed = new LinkedHashMap<>();
      computed.put("FREQ", scale(frequency));
      computed.put("FINAL", scale(fin));
      return new Evaluation(computed, admission(frequency), result(fin, TEN), scale(fin));
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Auxiliares

  private static BigDecimal sum(Map<String, BigDecimal> values, List<String> codes) {
    BigDecimal total = BigDecimal.ZERO;
    for (String code : codes) {
      total = total.add(values.get(code));
    }
    return total;
  }

  /** Admitido com 10 ou mais; compara o valor exacto, tal como a folha de Excel. */
  private static String admission(BigDecimal frequency) {
    return frequency.compareTo(TEN) >= 0 ? ADMITTED : EXCLUDED;
  }

  /** Aprovado só acima do limite (10; 12 no exame externo de inglês). */
  private static String result(BigDecimal value, BigDecimal limit) {
    return value.compareTo(limit) > 0 ? APPROVED : REJECTED;
  }

  private static BigDecimal scale(BigDecimal value) {
    return value.setScale(2, RoundingMode.HALF_UP);
  }
}
