package mz.lhuvuka.assessments;

public record AssessmentSheetRequest(Long courseId, String model) {
  public AssessmentSheetRequest(Long courseId) {
    this(courseId, null);
  }
}
