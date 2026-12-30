package mz.cacoin.staff.secretary;

import mz.cacoin.staff.StaffCategoryController;
import mz.cacoin.staff.StaffService;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/staff/secretary")
public class SecretaryStaffController extends StaffCategoryController {
  public SecretaryStaffController(StaffService staff) {
    super(staff, "secretary");
  }
}
