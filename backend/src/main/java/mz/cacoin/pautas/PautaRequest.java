package mz.cacoin.pautas;

public record PautaRequest(Long studentId, Integer year, String model) {
  public PautaRequest(Long studentId, Integer year) {
    this(studentId, year, null);
  }
}
