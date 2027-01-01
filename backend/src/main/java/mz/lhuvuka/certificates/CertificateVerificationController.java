package mz.lhuvuka.certificates;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Pública (prefixo /api/auth/): é aberta por quem lê o QR code de um certificado ou de uma
 * declaração e só devolve a informação que confirma a credibilidade do documento.
 */
@RestController
@RequestMapping("/api/auth/verification")
@RequiredArgsConstructor
public class CertificateVerificationController {
  private final CertificateVerificationService verification;

  /** QR do certificado: o número do certificado (p. ex. CACOIN2026010001). */
  @GetMapping("/certificate/{number}")
  public CertificateVerificationService.Verification certificate(@PathVariable String number) {
    return verification.certificate(number);
  }

  /** QR da declaração: o código do estudante. */
  @GetMapping("/declaration/{code}")
  public CertificateVerificationService.Verification declaration(@PathVariable String code) {
    return verification.declaration(code);
  }
}
