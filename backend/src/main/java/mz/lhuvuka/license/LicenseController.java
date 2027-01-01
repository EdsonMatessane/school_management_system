package mz.lhuvuka.license;

import java.util.List;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.users.AuthService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class LicenseController {
  private final LicenseService license;
  private final AuthService auth;

  /** audience: admin, hr, teacher, other, student ou null (sem sessão). */
  public record Response(LicenseService.Status license, String audience) {}

  public record Activation(String code) {}

  /** Aberta mesmo com a licença expirada, para se poder ver o estado e activar. */
  @GetMapping("/api/auth/license")
  public Response status(
      @RequestHeader(value = "Authorization", required = false) String authorization) {
    return new Response(license.status(), audience(authorization));
  }

  @PostMapping("/api/auth/license/activate")
  public LicenseService.Status activate(@RequestBody Activation request) {
    return license.activate(request == null ? null : request.code());
  }

  @GetMapping("/api/settings/license/history")
  public List<LicenseHistory> history() {
    return license.history();
  }

  private String audience(String authorization) {
    if (authorization == null || !authorization.startsWith("Bearer ")) return null;
    try {
      return auth.welcome(authorization.substring(7)).audience();
    } catch (RuntimeException invalid) {
      return null;
    }
  }
}
