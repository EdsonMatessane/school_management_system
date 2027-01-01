package mz.lhuvuka.cards;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Pública (prefixo /api/auth/): é aberta por quem lê o QR code de um cartão. */
@RestController
@RequestMapping("/api/auth/card")
@RequiredArgsConstructor
public class CardPublicController {
  private final CardPublicService cards;

  @GetMapping("/student/{code}")
  public CardPublicService.StudentCard student(@PathVariable String code) {
    return cards.student(code);
  }

  @GetMapping("/staff/{code}")
  public CardPublicService.StaffCard staff(@PathVariable String code) {
    return cards.staff(code);
  }
}
