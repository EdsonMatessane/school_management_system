package mz.lhuvuka.students;

import java.util.List;
import lombok.RequiredArgsConstructor;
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

@RestController
@RequestMapping("/api/students/applications")
@RequiredArgsConstructor
public class StudentApplicationController {
  private final StudentApplicationService applications;

  @GetMapping
  public List<StudentApplicationResponse> list() {
    return applications.list();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public StudentApplicationResponse create(@RequestBody StudentApplicationRequest request) {
    return applications.create(request);
  }

  @PutMapping("/{id}")
  public StudentApplicationResponse update(
      @PathVariable Long id, @RequestBody StudentApplicationRequest request) {
    return applications.update(id, request);
  }

  @PostMapping("/{id}/approval")
  public StudentEnrollmentResponse approve(@PathVariable Long id) {
    return applications.approve(id);
  }

  @PostMapping("/{id}/rejection")
  public StudentApplicationResponse reject(
      @PathVariable Long id, @RequestBody StudentRejectionRequest request) {
    return applications.reject(id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable Long id) {
    applications.delete(id);
  }
}
