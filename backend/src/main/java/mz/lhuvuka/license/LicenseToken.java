package mz.lhuvuka.license;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Base64;

/** Código de licença assinado e calendário dos avisos. Java puro, sem dependências. */
public record LicenseToken(
    String installationId, LocalDate validUntil, long issuedAt, String serial, int amount,
    String institution) {

  public static final String PREFIX = "CACOIN1";

  public enum Stage { ACTIVE, WARNING, URGENT, CRITICAL, EXPIRED }

  /** Lê o código e confirma a assinatura; lança IllegalArgumentException se não for válido. */
  public static LicenseToken verify(String code, String publicKey) {
    String[] parts = (code == null ? "" : code.replaceAll("\\s", "")).split("\\.");
    if (parts.length != 3 || !PREFIX.equals(parts[0])) {
      throw new IllegalArgumentException("O código de licença não é válido");
    }
    try {
      byte[] payload = Base64.getUrlDecoder().decode(parts[1]);
      Signature signature = Signature.getInstance("Ed25519");
      signature.initVerify(KeyFactory.getInstance("Ed25519")
          .generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(publicKey))));
      signature.update(payload);
      if (!signature.verify(Base64.getUrlDecoder().decode(parts[2]))) {
        throw new IllegalArgumentException("A assinatura da licença não é válida");
      }
      String[] fields = new String(payload, StandardCharsets.UTF_8).split("\n", 7);
      if (fields.length != 7 || !"v1".equals(fields[0])) {
        throw new IllegalArgumentException("Versão de licença desconhecida");
      }
      return new LicenseToken(
          fields[1], LocalDate.parse(fields[2]), Long.parseLong(fields[3]), fields[4],
          Integer.parseInt(fields[5]), fields[6]);
    } catch (GeneralSecurityException | java.time.DateTimeException error) {
      throw new IllegalArgumentException("O código de licença não é válido");
    }
  }

  /** Avisos a partir de dois meses antes (20 de Dezembro); válida até ao fim do próprio dia. */
  public static Stage stage(LocalDate today, LocalDate validUntil) {
    if (today.isAfter(validUntil)) return Stage.EXPIRED;
    long days = ChronoUnit.DAYS.between(today, validUntil);
    if (days <= 7) return Stage.CRITICAL;
    if (days <= 30) return Stage.URGENT;
    return today.isBefore(validUntil.minusMonths(2)) ? Stage.ACTIVE : Stage.WARNING;
  }
}
