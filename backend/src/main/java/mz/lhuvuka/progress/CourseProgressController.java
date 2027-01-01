package mz.lhuvuka.progress;

import java.util.List;
import lombok.RequiredArgsConstructor;
import mz.lhuvuka.progress.CourseProgressDtos.CourseProgress;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/students/{studentId}/course-progress")
@RequiredArgsConstructor
public class CourseProgressController {
  private final CourseProgressService progress;

  @GetMapping
  public List<CourseProgress> list(@PathVariable Long studentId) {
    return progress.forStudent(studentId);
  }
}
