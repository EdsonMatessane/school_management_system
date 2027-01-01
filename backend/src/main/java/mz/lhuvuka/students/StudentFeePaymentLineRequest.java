package mz.lhuvuka.students;

import java.math.BigDecimal;

public record StudentFeePaymentLineRequest(Long chargeId, BigDecimal amount) {}
