package mz.lhuvuka.certificates;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Certificado emitido. Segue a regra da base de dados: da pessoa guarda só o ID (estudante em
 * students, RH em staff_members); o nome e o código vão-se buscar à tabela própria.
 */
@Entity
@Table(
    name = "certificates",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_certificates_pauta_model", columnNames = {"pauta_entry_id", "model_code"}))
@Getter
@Setter
@NoArgsConstructor
public class Certificate {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "certificate_number", length = 30)
  private String certificateNumber;

  @Column(name = "model_code", nullable = false, length = 40)
  private String modelCode;

  @Column(name = "student_id", nullable = false)
  private Long studentId;

  /** Vazio no Diploma de Honra, que não depende de pauta. */
  @Column(name = "pauta_entry_id")
  private Long pautaEntryId;

  /** Média final lida da pauta no momento da emissão. */
  @Column(name = "final_average")
  private Integer finalAverage;

  /** Informação editável em JSON (curso, período, formador, director, data e dizeres). */
  @Column(columnDefinition = "TEXT", nullable = false)
  private String content;

  @Column(name = "created_by_account_id")
  private Long createdByAccountId;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  /** Funcionário de RH (staff_members) a quem o administrador reencaminhou o certificado. */
  @Column(name = "shared_to_id")
  private Long sharedToId;

  @Column(name = "shared_by_account_id")
  private Long sharedByAccountId;

  @Column(name = "shared_at")
  private Instant sharedAt;

  @Column(name = "received_at")
  private Instant receivedAt;

  /** O RH marcou o certificado como impresso. */
  @Column(name = "printed_at")
  private Instant printedAt;

  /** O RH marcou o certificado como entregue. */
  @Column(name = "delivered_at")
  private Instant deliveredAt;

  @PrePersist
  private void setCreatedAtIfMissing() {
    if (createdAt == null) {
      createdAt = Instant.now();
    }
  }
}
