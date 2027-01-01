package mz.lhuvuka.staff.secretary;

import mz.lhuvuka.staff.StaffCategoryController;
import mz.lhuvuka.staff.StaffService;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/staff/secretary")
public class SecretaryStaffController extends StaffCategoryController {
  public SecretaryStaffController(StaffService staff) {
    super(staff, "secretary");
  }
}
