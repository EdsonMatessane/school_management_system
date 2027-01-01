package mz.lhuvuka.certificates;

import java.util.List;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.certificates.CertificateDtos.Response;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Certificados Compartilhados: o RH vê só os que o administrador lhe reencaminhou. */
@RestController
@RequestMapping("/api/shared-certificates")
@RequiredArgsConstructor
public class SharedCertificateController {
  private final CertificateService certificates;

  @GetMapping
  public List<Response> list() {
    return certificates.shared();
  }

  @PutMapping("/{id}/received")
  public Response received(@PathVariable Long id) {
    return certificates.markReceived(id);
  }

  @PutMapping("/{id}/printed")
  public Response printed(@PathVariable Long id) {
    return certificates.markPrinted(id);
  }

  @PutMapping("/{id}/delivered")
  public Response delivered(@PathVariable Long id) {
    return certificates.markDelivered(id);
  }
}
