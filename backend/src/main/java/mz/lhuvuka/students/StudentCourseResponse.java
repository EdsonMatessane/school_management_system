package mz.lhuvuka.students;

import java.math.BigDecimal;
import java.time.LocalDate;

public record StudentCourseResponse(
    Long enrollmentId,
    Long courseId,
    String courseName,
    String categoryName,
    String levelName,
    String modalityName,
    LocalDate enrollmentDate,
    Integer durationMonths,
    String monthlyFeeType,
    BigDecimal monthlyFeeAmount,
    String enrollmentFeeType,
    BigDecimal enrollmentFeeAmount,
    String manualFeeType,
    BigDecimal manualFeeAmount) {}
