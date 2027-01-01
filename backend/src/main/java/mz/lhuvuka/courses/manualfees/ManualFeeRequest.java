package mz.lhuvuka.courses.manualfees;

import java.math.BigDecimal;

public record ManualFeeRequest(String type, String description, BigDecimal amount) {}
