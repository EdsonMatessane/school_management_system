package mz.cacoin.common;

import java.text.Normalizer;
import java.util.Locale;

public final class TextNormalizer {
  private TextNormalizer() {}

  public static String normalize(String value) {
    if (value == null) {
      return null;
    }
    // Os acentos são mantidos; a comparação sem acentos é feita no PostgreSQL (ver AccentSql).
    return Normalizer.normalize(value, Normalizer.Form.NFC)
        .toUpperCase(Locale.forLanguageTag("pt-MZ"));
  }

  public static String toDisplay(String value) {
    if (value == null || value.isEmpty()) {
      return value;
    }
    String lowercase = value.toLowerCase(Locale.forLanguageTag("pt-MZ"));
    return lowercase.substring(0, 1).toUpperCase(Locale.forLanguageTag("pt-MZ"))
        + lowercase.substring(1);
  }
}
