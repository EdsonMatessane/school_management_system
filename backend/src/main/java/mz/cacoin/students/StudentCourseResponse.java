package mz.cacoin.students;

import java.time.LocalDate;

public record StudentCourseResponse(
    Long enrollmentId,
    Long courseId,
    String courseName,
    String categoryName,
    String levelName,
    String modalityName,
    LocalDate enrollmentDate) {}
