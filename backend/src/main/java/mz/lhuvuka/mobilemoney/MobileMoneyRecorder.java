package mz.lhuvuka.mobilemoney;

import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.attendances.AttendanceJustificationPaymentRequest;
import mz.lhuvuka.attendances.AttendanceService;
import mz.lhuvuka.exams.ExamRegistrationPaymentRequest;
import mz.lhuvuka.exams.ExamRegistrationService;
import mz.lhuvuka.graduations.GraduationRegistrationPaymentRequest;
import mz.lhuvuka.graduations.GraduationRegistrationService;
import mz.lhuvuka.payments.methods.PaymentMethod;
import mz.lhuvuka.payments.methods.PaymentMethodRepository;
import mz.lhuvuka.settings.SystemDate;
import mz.lhuvuka.students.StudentFeePaymentRequest;
import mz.lhuvuka.students.StudentFeeService;
import mz.lhuvuka.suspensions.SuspensionRegistrationPaymentRequest;
import mz.lhuvuka.suspensions.SuspensionRegistrationService;
import mz.lhuvuka.tests.TestRegistrationPaymentRequest;
import mz.lhuvuka.tests.TestRegistrationService;
import mz.lhuvuka.uniforms.UniformOrderPaymentRequest;
import mz.lhuvuka.uniforms.UniformOrderService;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
public class MobileMoneyRecorder {
  private final PaymentMethodRepository paymentMethods;
  private final StudentFeeService fees;
  private final TestRegistrationService tests;
  private final ExamRegistrationService exams;
  private final UniformOrderService uniforms;
  private final GraduationRegistrationService graduations;
  private final SuspensionRegistrationService suspensions;
  private final AttendanceService attendances;

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void record(MobileMoneyTransaction transaction) {
    String method = ensureMethod(MobileMoneyWallet.valueOf(transaction.getWallet()).label());
    LocalDate date = SystemDate.today();
    String reference = transaction.getReference();
    BigDecimal amount = transaction.getAmount();
    Long id = transaction.getItemId();
    switch (MobileMoneyKind.valueOf(transaction.getKind())) {
      case INSCRICAO, MENSALIDADE ->
          fees.recordPayment(id, new StudentFeePaymentRequest(amount, date, method, reference));
      case TESTE ->
          tests.recordPayment(id, new TestRegistrationPaymentRequest(amount, date, method, reference));
      case EXAME ->
          exams.recordPayment(id, new ExamRegistrationPaymentRequest(amount, date, method, reference));
      case UNIFORME ->
          uniforms.pay(id, new UniformOrderPaymentRequest(date, method, reference));
      case GRADUACAO ->
          graduations.pay(id, new GraduationRegistrationPaymentRequest(date, method, reference));
      case TRANCAMENTO ->
          suspensions.pay(id, new SuspensionRegistrationPaymentRequest(date, method, reference));
      case PRESENCA ->
          attendances.payJustification(
              id, new AttendanceJustificationPaymentRequest(date, method, reference));
    }
  }

  private String ensureMethod(String name) {
    PaymentMethod method = paymentMethods.findByNameIgnoreCase(name).orElseGet(() -> {
      PaymentMethod created = new PaymentMethod();
      created.setName(name);
      created.setDescription("Mobile Money");
      return created;
    });
    method.setActive(true);
    return paymentMethods.save(method).getName();
  }
}
