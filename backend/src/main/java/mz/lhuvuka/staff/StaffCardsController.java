package mz.lhuvuka.staff;

import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.photos.DocumentIssue;
import mz.lhuvuka.photos.DocumentIssueService;
import mz.lhuvuka.photos.PersonPhotoService;
import mz.lhuvuka.portal.PortalDtos;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Gestão de Cartões dos funcionários (secretaria e RH): fotografias e registo de emissão. */
@RestController
@RequestMapping("/api/staff-cards")
@RequiredArgsConstructor
public class StaffCardsController {
  public record CardsRequest(List<Long> ids) {}

  private final StaffRepository staff;
  private final PersonPhotoService photos;
  private final DocumentIssueService issues;

  @GetMapping("/photos")
  public Map<Long, String> photos() {
    return photos.findStaffPhotos(staff.findAll().stream().map(StaffMember::getId).toList());
  }

  @PutMapping("/{staffId}/photo")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void savePhoto(@PathVariable Long staffId, @RequestBody PortalDtos.PhotoRequest request) {
    require(staffId);
    photos.saveStaff(staffId, request.photo());
  }

  @DeleteMapping("/{staffId}/photo")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void removePhoto(@PathVariable Long staffId) {
    require(staffId);
    photos.removeStaff(staffId);
  }

  @PostMapping("/issued")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void issued(@RequestBody CardsRequest request) {
    if (request == null || request.ids() == null) return;
    request.ids().stream()
        .filter(id -> id != null && staff.existsById(id))
        .forEach(id -> issues.recordStaff(id, DocumentIssue.CARD));
  }

  private void require(Long staffId) {
    if (!staff.existsById(staffId)) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Funcionário não encontrado");
    }
  }
}
