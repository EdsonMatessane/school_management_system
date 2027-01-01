package mz.lhuvuka.pautas;

public record PautaRequest(Long studentId, Integer year, String model, Long courseId) {
  public PautaRequest(Long studentId, Integer year, String model) {
    this(studentId, year, model, null);
  }

  public PautaRequest(Long studentId, Integer year) {
    this(studentId, year, null, null);
  }
}
