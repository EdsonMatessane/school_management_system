package mz.cacoin.students;

import java.util.List;

public record StudentApplicationRequest(
    StudentEnrollmentRequest student, List<Long> extraCourseIds) {}
