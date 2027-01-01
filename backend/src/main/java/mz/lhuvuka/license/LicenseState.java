package mz.lhuvuka.license;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Linha única do sistema principal. As repartições lêem esta tabela. Sem dados de pessoas. */
@Entity
@Table(name = "license_state")
@Getter
@Setter
@NoArgsConstructor
public class LicenseState {
  public static final long SINGLE_ID = 1L;

  @Id
  private Long id = SINGLE_ID;

  @Column(name = "installation_id", nullable = false, length = 40)
  private String installationId;

  @Column(columnDefinition = "TEXT")
  private String code;

  /** Data real mais avançada já vista: detecta o relógio do servidor atrasado. */
  @Column(name = "last_seen")
  private LocalDate lastSeen;
}
