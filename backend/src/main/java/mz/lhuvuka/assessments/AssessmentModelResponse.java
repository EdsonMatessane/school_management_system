package mz.lhuvuka.assessments;

import java.util.List;

public record AssessmentModelResponse(String code, String name, List<Column> columns) {
  public record Column(String code, String group, String shortLabel, String label, String kind) {}

  static AssessmentModelResponse of(GradeModels.Model model) {
    return new AssessmentModelResponse(
        model.code(),
        model.name(),
        model.columns().stream()
            .map(column -> new Column(
                column.code(), column.group(), column.shortLabel(), column.label(),
                column.kind().name()))
            .toList());
  }
}
