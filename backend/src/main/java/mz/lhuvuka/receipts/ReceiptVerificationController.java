package mz.lhuvuka.receipts;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Pública (prefixo /api/auth/): aberta por quem lê o QR code de um recibo. */
@RestController
@RequiredArgsConstructor
public class ReceiptVerificationController {
  private final ReceiptVerificationService verification;

  @GetMapping("/api/auth/verification/receipt/{code}")
  public ReceiptVerificationService.Verification receipt(@PathVariable String code) {
    return verification.verify(code);
  }
}
