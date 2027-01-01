package mz.lhuvuka.staff.hr;

import mz.lhuvuka.staff.StaffCategoryController;
import mz.lhuvuka.staff.StaffService;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/staff/hr")
public class HrStaffController extends StaffCategoryController {
  public HrStaffController(StaffService staff) {
    super(staff, "hr");
  }
}
