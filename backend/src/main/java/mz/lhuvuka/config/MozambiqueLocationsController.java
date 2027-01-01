package mz.lhuvuka.config;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/locations")
public class MozambiqueLocationsController {
  @GetMapping("/mozambique")
  public List<MozambiqueLocations.ProvinceData> getMozambiqueLocations() {
    return MozambiqueLocations.getAll();
  }
}
