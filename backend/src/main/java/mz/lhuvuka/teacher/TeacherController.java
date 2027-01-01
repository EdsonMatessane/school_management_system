package mz.lhuvuka.teacher;

import mz.lhuvuka.photos.DocumentIssueService;
import mz.lhuvuka.photos.PersonPhotoService;
import mz.lhuvuka.portal.PortalDtos;
import mz.lhuvuka.users.UserAccountRepository;
import mz.lhuvuka.users.UserAccount;
import mz.lhuvuka.audit.AuditContext;
import java.util.Set;
import mz.lhuvuka.staff.StaffResponse;
import mz.lhuvuka.staff.StaffService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/teacher")
public class TeacherController {
  public record TeacherProfile(StaffResponse staff, Set<Long> courseIds) {}

  private final StaffService staff;
  private final UserAccountRepository accounts;
  private final TeacherNotificationService notifications;
  private final PersonPhotoService photos;
  private final DocumentIssueService issues;

  public TeacherController(
      StaffService staff,
      UserAccountRepository accounts,
      TeacherNotificationService notifications,
      PersonPhotoService photos,
      DocumentIssueService issues) {
    this.staff = staff;
    this.accounts = accounts;
    this.notifications = notifications;
    this.photos = photos;
    this.issues = issues;
  }

  public record PhotoResponse(String photo) {}

  /** Fotografia do cartão do funcionário autenticado; só leitura (quem a define é a secretaria). */
  @GetMapping("/photo")
  public PhotoResponse photo() {
    return new PhotoResponse(photos.findStaff(currentStaffId()).orElse(null));
  }

  /** Regista que o funcionário descarregou o cartão ou a carta. */
  @PostMapping("/documents/issued")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void issued(@RequestBody PortalDtos.IssuedRequest request) {
    issues.recordStaff(currentStaffId(), request.document());
  }

  private Long currentStaffId() {
    TeacherContext.Scope scope = TeacherContext.current();
    if (scope != null) {
      return scope.staffId();
    }
    AuditContext.Actor actor = AuditContext.current();
    UserAccount account = actor == null ? null : accounts.findById(actor.accountId()).orElse(null);
    if (account == null || !UserAccount.STAFF.equals(account.getKind())
        || account.getStaffId() == null) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "A conta não é de um funcionário com portal");
    }
    return account.getStaffId();
  }

  @GetMapping("/notifications")
  public TeacherNotificationService.Notifications notifications() {
    TeacherContext.Scope scope = TeacherContext.current();
    if (scope == null) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "A conta não é de um professor");
    }
    return notifications.notifications(scope.staffId());
  }

  /** Perfil do professor autenticado; recusa contas que não são de professores. */
  @GetMapping("/me")
  public TeacherProfile me() {
    TeacherContext.Scope scope = TeacherContext.current();
    if (scope == null) {
      return hrProfile();
    }
    StaffResponse self = staff.list(scope.staffType()).stream()
        .filter(item -> scope.staffId().equals(item.id()))
        .findFirst()
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.NOT_FOUND, "O professor não foi encontrado"));
    return new TeacherProfile(self, scope.courseIds());
  }

  /** RH e Secretaria: o perfil é pedido sem âmbito pessoal (no arranque da aplicação). */
  private TeacherProfile hrProfile() {
    AuditContext.Actor actor = AuditContext.current();
    UserAccount account = actor == null ? null : accounts.findById(actor.accountId()).orElse(null);
    if (account == null || !UserAccount.STAFF.equals(account.getKind())
        || account.getStaffId() == null) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "A conta não é de um funcionário com portal");
    }
    StaffResponse self = java.util.stream.Stream.of(TeacherPolicy.HR, TeacherPolicy.SECRETARY)
        .flatMap(type -> staff.list(type).stream())
        .filter(item -> account.getStaffId().equals(item.id()))
        .findFirst()
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.FORBIDDEN, "A conta não é de um funcionário com portal"));
    return new TeacherProfile(self, Set.of());
  }
}
