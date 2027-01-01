package mz.lhuvuka.staff.teachers;

import mz.lhuvuka.staff.StaffCategoryController;
import mz.lhuvuka.staff.StaffService;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/staff/teachers")
public class TeacherStaffController extends StaffCategoryController {
  public TeacherStaffController(StaffService staff) {
    super(staff, "teachers");
  }
}
