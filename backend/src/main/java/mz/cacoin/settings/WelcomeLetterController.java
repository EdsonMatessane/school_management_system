package mz.cacoin.settings;

import java.time.Instant;
import lombok.RequiredArgsConstructor;
import mz.cacoin.audit.AuditContext;
import mz.cacoin.users.UserAccount;
import mz.cacoin.users.UserSettings;
import mz.cacoin.users.UserSettingsService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
public class WelcomeLetterController {
  private static final int MAX_TEXT = 1500;

  private final WelcomeLetterRepository letters;
  private final UserSettingsService userSettings;

  public record Texts(
      String title,
      String salutation,
      String body,
      String accessTitle,
      String accessText,
      String passwordText,
      String signature) {}

  public record PasswordRules(
      int maxLength, int maxUppercase, int minDigits, int minSpecial, int maxAttempts) {}

  public record Response(Texts texts, PasswordRules passwordRules) {}

  /** Pública (como o cabeçalho): só o modelo da carta e as regras da palavra-passe. */
  @GetMapping("/api/auth/welcome-letter")
  public Response get() {
    return response(letters.findById(WelcomeLetter.SINGLE_ID).orElseGet(WelcomeLetter::new));
  }

  @PutMapping("/api/settings/welcome-letter")
  public Response update(@RequestBody Texts request) {
    AuditContext.Actor actor = AuditContext.current();
    if (actor != null && !UserAccount.ADMIN.equals(actor.kind())) {
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Só o administrador altera a Welcome Letter");
    }
    WelcomeLetter letter =
        letters.findById(WelcomeLetter.SINGLE_ID).orElseGet(WelcomeLetter::new);
    letter.setTitle(clean(request.title()));
    letter.setSalutation(clean(request.salutation()));
    letter.setBody(clean(request.body()));
    letter.setAccessTitle(clean(request.accessTitle()));
    letter.setAccessText(clean(request.accessText()));
    letter.setPasswordText(clean(request.passwordText()));
    letter.setSignature(clean(request.signature()));
    letter.setUpdatedAt(Instant.now());
    return response(letters.save(letter));
  }

  private Response response(WelcomeLetter letter) {
    UserSettings rules = userSettings.current();
    return new Response(
        new Texts(
            letter.getTitle(), letter.getSalutation(), letter.getBody(), letter.getAccessTitle(),
            letter.getAccessText(), letter.getPasswordText(), letter.getSignature()),
        new PasswordRules(
            rules.getMaxLength(), rules.getMaxUppercase(), rules.getMinDigits(),
            rules.getMinSpecial(), rules.getMaxAttempts()));
  }

  private static String clean(String value) {
    if (value == null || value.isBlank()) return null;
    if (value.length() > MAX_TEXT) {
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Cada texto pode ter até " + MAX_TEXT + " caracteres");
    }
    return value.trim();
  }
}
