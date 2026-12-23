package mz.cacoin.reports;

import jakarta.persistence.EntityManager;
import java.time.*;
import java.util.*;
import java.util.function.*;
import lombok.RequiredArgsConstructor;
import mz.cacoin.common.StudentCodes;
import mz.cacoin.staff.*;
import mz.cacoin.students.Student;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Relatórios simples: entidade, campo da data (null = situação actual) e "Coluna=caminho". */
@Component
@RequiredArgsConstructor
class ExtraReports {
  private final EntityManager entities;
  private final StaffService staffService;

  private record Spec(String entity, String date, String columns) {}

  private static final Map<String, Spec> SPECS = Map.ofEntries(
      Map.entry("students-all", new Spec("Student", null, "Código do Estudante=@code;Nome=@self;Género=gender;Data de Nascimento=birthDate;Número de BI=biNumber;Telefone=phone;Email=email;Endereço=address;Activo=active")),
      Map.entry("courses", new Spec("Course", null, "Curso*=@self;Duração (meses)=durationMonths;Activo=active")),
      Map.entry("modules", new Spec("Module", null, "N.º do módulo=moduleNumber;Módulo=name;Curso*=course;Activo=active")),
      Map.entry("disciplines", new Spec("Discipline", null, "N.º da disciplina=disciplineNumber;Disciplina=name;Curso*=course;Activo=active")),
      Map.entry("attendance", new Spec("AttendanceRecord", "attendanceDate", "Código do Estudante=student.@code;Nome=student;Curso*=course;Docente=teacher;Data=attendanceDate;Estado=status;Taxa de justificação=justificationFee;Data da justificação=justificationDate;Justificação paga=justificationPaid")),
      Map.entry("exam-registrations", new Spec("ExamRegistration", "createdAt", "Código do Estudante=student.@code;Nome=student;Curso*=course;Tipo=examType;Valor=amount;Pago=paidAmount;Data=createdAt")),
      Map.entry("test-registrations", new Spec("TestRegistration", "createdAt", "Código do Estudante=student.@code;Nome=student;Curso*=course;Tipo=testType;Valor=amount;Pago=paidAmount;Data=createdAt")),
      Map.entry("exams", new Spec("StudentExam", "createdAt", "Exame=name;Curso*=course;Módulo=module.name;Disciplina=discipline.name;Nota máxima=maxGrade;Concluído=completed;Criado em=createdAt")),
      Map.entry("tests", new Spec("StudentTest", "createdAt", "Teste=name;Curso*=course;Módulo=module.name;Disciplina=discipline.name;Nota máxima=maxGrade;Concluído=completed;Criado em=createdAt")),
      Map.entry("pautas", new Spec("PautaEntry", "createdAt", "Código do Estudante=student.@code;Nome=student;Curso*=course;Ano académico=academicYear;Frequência=frequency;Exame 1=exam1;Exame 2=exam2;Trabalho=work;Média final=finalAverage;Resultado=result;Estado=status")),
      Map.entry("uniforms", new Spec("UniformOrder", "createdAt", "Código do Estudante=student.@code;Nome=student;Curso*=course;Tamanho=size;Valor=amount;Pago=paid;Entregue=delivered;Data de entrega=deliveryDate;Observação=observation")),
      Map.entry("staff-all", new Spec("StaffMember", null, "Código do Funcionário=@code;Nome=@self;Género=gender;Número de BI=biNumber;NUIT=nuit;Telefone=phone;Email=email;Activo=active")),
      Map.entry("staff-attendance", new Spec("StaffAttendanceRecord", "attendanceDate", "Código do Funcionário=staff.@code;Nome=staff;Data=attendanceDate;Estado=status;Taxa de justificação=justificationFee;Data da justificação=justificationDate;Justificação paga=justificationPaid")),
      Map.entry("leaves", new Spec("LeaveRequest", "leaveDate", "Código do Funcionário=staffMember.@code;Nome=staffMember;Data do pedido=requestDate;Data de saída=leaveDate;Data de regresso=returnDate;Dias=daysCalculated;Motivo=reason;Estado=status")),
      Map.entry("salary-registrations", new Spec("SalaryRegistration", null, "Código do Funcionário=staff.@code;Nome=staff;Cargo=position.name;Tipo de Salário=salaryType.name;Salário=salary;Tipo de Bónus=bonusType.name;Bónus=bonus;Banco=bankName;NIB=nib")),
      Map.entry("purchases", new Spec("Purchase", "acquisitionDate", "Artigo=itemName;Quantidade=quantity;Unidade=quantityUnit;Loja=store;Endereço=address;Preço unitário=unitPrice;Total=totalPrice;Especificação=specification;Data do pedido=requestDate;Data de aquisição=acquisitionDate;Estado=status")),
      Map.entry("sales", new Spec("Sale", "saleDate", "Artigo=itemName;Quantidade=quantity;Preço unitário=unitPrice;Total=totalPrice;Comprador=buyer;Data=saleDate;Estado=status")),
      Map.entry("returns", new Spec("PurchaseReturn", "returnDate", "Artigo=itemName;Quantidade=quantity;Loja=store;Total=totalPrice;Motivo=reason;Motivo de rejeição=rejectionReason;Data=returnDate;Estado=status")),
      Map.entry("internal-expenses", new Spec("InternalExpense", "expenseDate", "Referência=reference;Título=title;Tipo=type;Data=expenseDate;Vencimento=dueDate;Total=totalAmount;Aprovado=approvedAmount;Departamento=department;Aprovação=approvalStatus;Pagamento=paymentStatus")),
      Map.entry("tasks", new Spec("Task", "createdAt", "Título=title;Descrição=description;Categoria da tarefa=category;Prioridade=priority;Início=startAt;Prazo=dueAt;Concluída em=completedAt;Estado=status")),
      Map.entry("notifications", new Spec("NotificationMessage", "createdAt", "Canal=channel;Destinatário=recipientType;Estudante=student;Funcionário=staffMember;Telefone manual=manualPhone;Mensagem=message;Enviada em=sentAt;Estado=status;Erro=error")),
      Map.entry("users", new Spec("UserAccount", null, "Código=code;Nome=firstName;Apelido=surname;Tipo=kind;Estado=status;Último acesso=lastAccessAt")),
      Map.entry("logs", new Spec("UserLog", "createdAt", "Data=createdAt;Usuário=actorCode;Acção=action;Entidade=entityName;Referência=entityRef")));

  ReportController.Report build(String type, Predicate<LocalDate> in, Function<Instant, LocalDate> day) {
    Spec spec = SPECS.get(type);
    if (spec == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Relatório desconhecido");
    Map<Long, String> staffCodes = new HashMap<>();
    for (String group : List.of("hr", "teachers", "other"))
      staffService.list(group).forEach(r -> staffCodes.put(r.id(), r.staffCode()));

    List<ReportController.Column> columns = new ArrayList<>();
    List<String> paths = new ArrayList<>();
    for (String part : spec.columns().split(";")) {
      String[] pair = part.split("=", 2);
      boolean course = pair[0].endsWith("*");
      add(columns, paths, course ? "Curso" : pair[0], course ? pair[1] + ".name" : pair[1]);
      if (course) {
        add(columns, paths, "Categoria", pair[1] + ".category.name");
        add(columns, paths, "Nível", pair[1] + ".level.name");
        add(columns, paths, "Modalidade", pair[1] + ".modality.name");
      }
    }

    List<Map<String, String>> rows = new ArrayList<>();
    for (Object item : entities.createQuery("select e from " + spec.entity() + " e", Object.class).getResultList()) {
      if (spec.date() != null) {
        Object date = read(item, spec.date());
        LocalDate local = date instanceof Instant instant ? day.apply(instant)
            : date instanceof LocalDateTime time ? time.toLocalDate() : (LocalDate) date;
        if (!in.test(local)) continue;
      }
      Map<String, String> row = new LinkedHashMap<>();
      for (int i = 0; i < paths.size(); i++) {
        Object value = item;
        for (String step : paths.get(i).split("\\.")) {
          if (value == null || step.equals("@self")) continue;
          if (!step.equals("@code")) value = read(value, step);
          else if (value instanceof Student student) value = StudentCodes.of(student);
          else value = staffCodes.get(((StaffMember) value).getId());
        }
        row.put("c" + i, format(value, day));
      }
      rows.add(row);
    }
    return new ReportController.Report(columns, rows);
  }

  private static void add(List<ReportController.Column> columns, List<String> paths, String label, String path) {
    columns.add(new ReportController.Column("c" + paths.size(), label));
    paths.add(path);
  }

  private static Object read(Object target, String field) {
    String suffix = Character.toUpperCase(field.charAt(0)) + field.substring(1);
    for (String method : List.of("get" + suffix, "is" + suffix)) {
      try {
        return target.getClass().getMethod(method).invoke(target);
      } catch (NoSuchMethodException ignored) {
        // tenta o nome seguinte
      } catch (ReflectiveOperationException failure) {
        throw new IllegalStateException(failure);
      }
    }
    throw new IllegalStateException("Campo de relatório inexistente: " + field);
  }

  private static String format(Object value, Function<Instant, LocalDate> day) {
    if (value instanceof Student s) return s.getFirstName() + " " + s.getSurname();
    if (value instanceof StaffMember s) return s.getFirstName() + " " + s.getSurname();
    if (value instanceof Boolean flag) return flag ? "Sim" : "Não";
    if (value instanceof Instant instant) return ReportController.text(day.apply(instant));
    if (value instanceof String textValue) {
      return textValue.isBlank() ? "—" : textValue.replaceAll("<[^>]+>", " ").replaceAll("\\s+", " ").trim();
    }
    return ReportController.text(value);
  }
}
