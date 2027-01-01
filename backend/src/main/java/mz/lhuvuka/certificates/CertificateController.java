package mz.lhuvuka.certificates;

import java.util.List;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.certificates.CertificateDtos.Candidate;
import mz.lhuvuka.certificates.CertificateDtos.CreateRequest;
import mz.lhuvuka.certificates.CertificateDtos.Model;
import mz.lhuvuka.certificates.CertificateDtos.Response;
import mz.lhuvuka.certificates.CertificateDtos.ShareRequest;
import mz.lhuvuka.certificates.CertificateDtos.UpdateRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Gestão de Certificados: só o administrador (o RH não tem acesso a estas rotas). */
@RestController
@RequestMapping("/api/certificates")
@RequiredArgsConstructor
public class CertificateController {
  private final CertificateService certificates;

  @GetMapping("/next-level")
  public java.util.Map<String, String> nextLevel(
      @org.springframework.web.bind.annotation.RequestParam String courseName,
      @org.springframework.web.bind.annotation.RequestParam(defaultValue = "") String levelName) {
    return java.util.Map.of("nextLevelName", certificates.nextLevel(courseName, levelName));
  }

  @GetMapping("/models")
  public List<Model> models() {
    return certificates.models();
  }

  @GetMapping("/candidates")
  public List<Candidate> candidates(@RequestParam String model) {
    return certificates.candidates(model);
  }

  @GetMapping
  public List<Response> list() {
    return certificates.list();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Response create(@RequestBody CreateRequest request) {
    return certificates.create(request);
  }

  @PutMapping("/{id}")
  public Response update(@PathVariable Long id, @RequestBody UpdateRequest request) {
    return certificates.update(id, request);
  }

  @PutMapping("/{id}/share")
  public Response share(@PathVariable Long id, @RequestBody ShareRequest request) {
    return certificates.share(id, request == null ? null : request.staffId());
  }
}
