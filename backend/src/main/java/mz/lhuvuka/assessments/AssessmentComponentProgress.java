package mz.lhuvuka.assessments;

public record AssessmentComponentProgress(
    String code, String label, int graded, int total, String group, String shortLabel) {
  public AssessmentComponentProgress(String code, String label, int graded, int total) {
    this(code, label, graded, total, null, label);
  }
}
