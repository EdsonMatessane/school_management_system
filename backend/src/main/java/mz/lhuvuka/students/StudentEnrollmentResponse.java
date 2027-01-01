package mz.lhuvuka.students;

public record StudentEnrollmentResponse(
    Long enrollmentId,
    String studentCode,
    String studentName,
    String courseName,
    Long studentId) {
  public StudentEnrollmentResponse(
      Long enrollmentId, String studentCode, String studentName, String courseName) {
    this(enrollmentId, studentCode, studentName, courseName, null);
  }
}
