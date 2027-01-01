package mz.lhuvuka.pautas;

import java.math.BigDecimal;

/** Coluna de uma pauta: nota lançada, valor calculado ou estado (admissão / resultado). */
public record PautaField(
    String code, String group, String label, String kind, BigDecimal value, String text) {}
