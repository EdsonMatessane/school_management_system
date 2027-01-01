package mz.lhuvuka.staff.other;

import mz.lhuvuka.staff.StaffCategoryController;
import mz.lhuvuka.staff.StaffService;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/staff/other")
public class OtherStaffController extends StaffCategoryController {
  public OtherStaffController(StaffService staff) {
    super(staff, "other");
  }
}
