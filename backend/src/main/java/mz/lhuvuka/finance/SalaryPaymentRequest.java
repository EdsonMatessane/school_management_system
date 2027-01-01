package mz.lhuvuka.finance;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Pedido de pagamento de salário. Com {@code customBonus} o bónus é o indicado no pedido (ou
 * nenhum); sem ele usa-se o bónus do cadastro.
 */
public record SalaryPaymentRequest(
    Long staffId,
    LocalDate month,
    BigDecimal amount,
    String observation,
    Long bonusTypeId,
    BigDecimal bonus,
    boolean customBonus) {
  public SalaryPaymentRequest(
      Long staffId, LocalDate month, BigDecimal amount, String observation) {
    this(staffId, month, amount, observation, null, null, false);
  }
}
