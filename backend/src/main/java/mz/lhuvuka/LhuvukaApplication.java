package mz.lhuvuka;

import java.util.TimeZone;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class LhuvukaApplication {
  public static void main(String[] args) {
    TimeZone.setDefault(TimeZone.getTimeZone("Africa/Maputo"));
    SpringApplication.run(LhuvukaApplication.class, args);
  }
}
