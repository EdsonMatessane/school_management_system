package mz.lhuvuka.certificates;

import java.text.Normalizer;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Ordem dos níveis de um curso (os níveis só têm nome). */
final class CourseLevels {
  private static final Pattern CEFR = Pattern.compile("\\b([abc])([12])\\b");
  private static final Pattern NUMBER = Pattern.compile("\\d+");
  private static final List<String> ROMAN =
      List.of("i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x");

  private CourseLevels() {}

  /** Nível a seguir ao actual entre os níveis do curso; vazio se for o último. */
  static String next(String current, Collection<String> levels) {
    int position = rank(current);
    if (position == Integer.MAX_VALUE) return "";
    return levels.stream()
        .filter(level -> rank(level) > position && rank(level) != Integer.MAX_VALUE)
        .min(Comparator.comparingInt(CourseLevels::rank))
        .orElse("");
  }

  static String plain(String value) {
    if (value == null) return "";
    return Normalizer.normalize(value, Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).trim();
  }

  private static int rank(String level) {
    String name = plain(level).replaceFirst("^(nivel|level)\\s*[-:]?\\s*", "");
    if (name.isEmpty() || name.startsWith("sem ")) return Integer.MAX_VALUE;
    Matcher cefr = CEFR.matcher(name);
    if (cefr.find()) return (cefr.group(1).charAt(0) - 'a') * 2 + Integer.parseInt(cefr.group(2));
    Matcher number = NUMBER.matcher(name);
    if (number.find()) return Integer.parseInt(number.group());
    int roman = ROMAN.indexOf(name);
    if (roman >= 0) return roman + 1;
    if (name.contains("pre")) return 3;
    if (name.contains("upper") || name.contains("superior")) return 5;
    if (name.startsWith("inter") || name.startsWith("medi")) return 4;
    if (name.startsWith("avanc") || name.startsWith("advanc")) return 6;
    if (name.startsWith("elementar") || name.startsWith("elementary")) return 2;
    if (name.startsWith("basic") || name.startsWith("inicia") || name.startsWith("beginner")) return 1;
    return Integer.MAX_VALUE;
  }
}
