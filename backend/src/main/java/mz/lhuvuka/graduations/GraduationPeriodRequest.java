package mz.lhuvuka.graduations;

import java.time.LocalDateTime;

public record GraduationPeriodRequest(LocalDateTime periodStart, LocalDateTime periodEnd) {}
