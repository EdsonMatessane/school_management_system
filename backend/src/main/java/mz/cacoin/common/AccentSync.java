package mz.cacoin.common;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.text.Normalizer;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import mz.cacoin.certificates.Certificate;
import mz.cacoin.certificates.CertificateRepository;
import mz.cacoin.courses.Course;
import mz.cacoin.courses.CourseRepository;
import mz.cacoin.students.StudentEnrollment;
import mz.cacoin.students.StudentEnrollmentRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * As inscrições e os certificados guardam uma cópia dos nomes. Quando um nome ganha acentos,
 * a cópia é actualizada (só quando a única diferença está nos acentos ou nas maiúsculas).
 */
@Component
@RequiredArgsConstructor
public class AccentSync {
  private final StudentEnrollmentRepository enrollments;
  private final CertificateRepository certificates;
  private final CourseRepository courses;
  private final ObjectMapper json;

  @Transactional
  public void sync() {
    for (StudentEnrollment item : enrollments.findAll()) {
      Course course = item.getCourse();
      if (course == null) continue;
      item.setCourseName(accented(item.getCourseName(), course.getName()));
      item.setCategoryName(accented(item.getCategoryName(), course.getCategory().getName()));
      item.setLevelName(accented(item.getLevelName(), course.getLevel().getName()));
      item.setModalityName(accented(item.getModalityName(), course.getModality().getName()));
      item.setMonthlyFeeType(accented(item.getMonthlyFeeType(), course.getMonthlyFee().getType()));
      item.setEnrollmentFeeType(
          accented(item.getEnrollmentFeeType(), course.getEnrollmentFee().getType()));
      item.setManualFeeType(accented(item.getManualFeeType(), course.getManualFee().getType()));
    }
    syncCertificates();
  }

  private void syncCertificates() {
    List<Course> all = courses.findAll();
    Map<String, String> courseNames = byKey(all.stream().map(Course::getName));
    Map<String, String> levelNames = byKey(all.stream().map(course -> course.getLevel().getName()));
    for (Certificate certificate : certificates.findAll()) {
      try {
        if (json.readTree(certificate.getContent()) instanceof ObjectNode content) {
          boolean changed = replace(content, "courseName", courseNames);
          changed |= replace(content, "levelName", levelNames);
          if (changed) certificate.setContent(json.writeValueAsString(content));
        }
      } catch (JsonProcessingException exception) {
        throw new IllegalStateException("Conteúdo de certificado inválido", exception);
      }
    }
  }

  private static boolean replace(ObjectNode content, String field, Map<String, String> names) {
    if (!content.hasNonNull(field)) return false;
    String current = content.get(field).asText();
    String name = names.get(key(current));
    if (name == null || name.equalsIgnoreCase(current)) return false;
    content.put(field, name);
    return true;
  }

  private static Map<String, String> byKey(Stream<String> names) {
    Map<String, String> result = new HashMap<>();
    names.forEach(name -> result.put(key(name), TextNormalizer.toDisplay(name)));
    return result;
  }

  private static String accented(String copy, String source) {
    return copy != null && key(copy).equals(key(source)) ? TextNormalizer.toDisplay(source) : copy;
  }

  private static String key(String value) {
    if (value == null) return "";
    return Normalizer.normalize(value, Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "").toUpperCase(Locale.ROOT).trim();
  }
}
