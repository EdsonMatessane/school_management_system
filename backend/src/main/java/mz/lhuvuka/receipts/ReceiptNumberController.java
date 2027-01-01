package mz.lhuvuka.receipts;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/receipt-numbers")
@RequiredArgsConstructor
public class ReceiptNumberController {
  private final ReceiptNumberService receipts;

  public record ReceiptNumberResponse(String number, String verificationCode) {}

  @GetMapping("/{kind}/{id}")
  public ReceiptNumberResponse get(@PathVariable String kind, @PathVariable Long id) {
    String number = receipts.numberFor(kind, id);
    return new ReceiptNumberResponse(number, receipts.verificationCodeFor(kind, id));
  }
}
