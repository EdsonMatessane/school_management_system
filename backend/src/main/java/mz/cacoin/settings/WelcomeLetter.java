package mz.cacoin.settings;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Textos da Welcome Letter que o administrador alterou (linha única). Um campo vazio usa o texto
 * por omissão do sistema, definido no frontend. Não guarda dados de pessoas.
 */
@Entity
@Table(name = "welcome_letter")
@Getter
@Setter
@NoArgsConstructor
public class WelcomeLetter {
  public static final long SINGLE_ID = 1L;

  @Id
  private Long id = SINGLE_ID;

  @Column(columnDefinition = "TEXT")
  private String title;

  @Column(columnDefinition = "TEXT")
  private String salutation;

  @Column(columnDefinition = "TEXT")
  private String body;

  @Column(name = "access_title", columnDefinition = "TEXT")
  private String accessTitle;

  @Column(name = "access_text", columnDefinition = "TEXT")
  private String accessText;

  @Column(name = "password_text", columnDefinition = "TEXT")
  private String passwordText;

  @Column(columnDefinition = "TEXT")
  private String signature;

  @Column(name = "updated_at")
  private Instant updatedAt;
}
