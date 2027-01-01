package mz.lhuvuka.common;

import java.text.Normalizer;

public final class TextNormalizer {
  private TextNormalizer() {}

  /** O texto é gravado como foi escrito: maiúsculas, minúsculas e acentos são mantidos. */
  public static String normalize(String value) {
    return value == null ? null : Normalizer.normalize(value, Normalizer.Form.NFC);
  }

  public static String toDisplay(String value) {
    return value;
  }
}
