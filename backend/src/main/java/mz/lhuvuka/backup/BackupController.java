package mz.lhuvuka.backup;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import mz.lhuvuka.audit.AuditContext;
import mz.lhuvuka.users.AuthGate;
import mz.lhuvuka.users.UserAccount;
import mz.lhuvuka.users.UserAccountRepository;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/backups")
public class BackupController {
  private final BackupService service;
  private final AuthGate gate;
  private final UserAccountRepository accounts;

  public BackupController(BackupService service, AuthGate gate, UserAccountRepository accounts) {
    this.service = service;
    this.gate = gate;
    this.accounts = accounts;
  }

  /** Só o administrador; devolve o nome para a coluna Autor. */
  private String administrator() {
    AuditContext.Actor actor = AuditContext.current();
    if (actor == null && !gate.required()) return "Administrador";
    if (actor == null || !UserAccount.ADMIN.equals(actor.kind())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas o administrador");
    }
    return accounts.findById(actor.accountId())
        .map(account -> ((account.getFirstName() == null ? "" : account.getFirstName()) + " "
            + (account.getSurname() == null ? "" : account.getSurname())).trim())
        .filter(name -> !name.isEmpty())
        .orElse(actor.code());
  }

  @GetMapping
  public List<BackupService.Info> list() throws IOException {
    administrator();
    return service.list();
  }

  @PostMapping
  public BackupService.Job create() {
    return service.startBackup(administrator(), "Manual");
  }

  /** Sem sessão (durante a actualização a tabela de contas está bloqueada): a chave é secreta. */
  @GetMapping("/job/{key}")
  public BackupService.Job job(@PathVariable String key) {
    BackupService.Job job = service.job(key);
    if (job == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    return job;
  }

  @GetMapping("/{id}/download")
  public ResponseEntity<Resource> download(@PathVariable String id) {
    administrator();
    Path file = service.file(id);
    return ResponseEntity.ok()
        .header(HttpHeaders.CONTENT_DISPOSITION,
            "attachment; filename=\"" + file.getFileName() + "\"")
        .header(HttpHeaders.CONTENT_TYPE, "application/zip")
        .body(new FileSystemResource(file));
  }

  @PostMapping("/{id}/restore")
  public BackupService.Job restore(@PathVariable String id) {
    administrator();
    return service.startRestore(service.file(id), false);
  }

  /** O corpo é o próprio ficheiro, sem o limite de tamanho do multipart. */
  @PostMapping(value = "/upload", consumes = "application/octet-stream")
  public BackupService.Job upload(InputStream body) throws IOException {
    administrator();
    Path file = service.temporaryFile();
    try {
      Files.copy(body, file, StandardCopyOption.REPLACE_EXISTING);
      return service.startRestore(file, true);
    } catch (IOException | RuntimeException error) {
      Files.deleteIfExists(file);
      throw error;
    }
  }

  @ExceptionHandler({IllegalStateException.class, IllegalArgumentException.class})
  public ResponseEntity<java.util.Map<String, String>> invalid(RuntimeException error) {
    return ResponseEntity.badRequest().body(java.util.Map.of("message", error.getMessage()));
  }
}
