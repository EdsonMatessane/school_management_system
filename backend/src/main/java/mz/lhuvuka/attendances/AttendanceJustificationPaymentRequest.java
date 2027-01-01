package mz.lhuvuka.attendances;

import java.time.LocalDate;

public record AttendanceJustificationPaymentRequest(
    LocalDate paymentDate, String method, String reference) {}
