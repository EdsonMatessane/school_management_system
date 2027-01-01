package mz.lhuvuka.progress;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class CourseProgressDtos {
  private CourseProgressDtos() {}

  /** Um teste ou exame do modelo de registo de notas do curso. */
  public record Step(
      String code, String group, String label, boolean done, BigDecimal grade, boolean absent) {}

  public record CourseProgress(
      Long courseId,
      String courseName,
      String categoryName,
      String levelName,
      String modalityName,
      LocalDate enrollmentDate,
      String status,
      String statusLabel,
      int percent,
      int graded,
      int total,
      String certificateNumber,
      Instant completedAt,
      List<Step> steps) {}
}
