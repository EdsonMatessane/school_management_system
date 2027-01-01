package mz.lhuvuka.common;

/** Comparação sem acentos feita no PostgreSQL (função translate), sem alterar o texto gravado. */
public final class AccentSql {
  private static final String FROM = "ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ";
  private static final String TO = "AAAAAEEEEIIIIOOOOOUUUUCN";
  public static final String PAIR = "'" + FROM + "', '" + TO + "'";

  private AccentSql() {}
}
