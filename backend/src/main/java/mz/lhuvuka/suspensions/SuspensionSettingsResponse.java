package mz.lhuvuka.suspensions;

import java.math.BigDecimal;

public record SuspensionSettingsResponse(BigDecimal fee, boolean feeActive) {}
