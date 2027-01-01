package mz.lhuvuka.students;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Inscrição à espera de aprovação. Só passa a estudante (com código, cursos e cobranças) depois de
 * aprovada; por isso não aparece em nenhum outro módulo do sistema.
 */
@Entity
@Table(name = "student_applications")
@Getter
@Setter
@NoArgsConstructor
public class StudentApplication {
  public static final String PENDING = "PENDING";
  public static final String REJECTED = "REJECTED";

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 16)
  private String status;

  @Column(name = "request_data", nullable = false, columnDefinition = "TEXT")
  private String requestData;

  /** Dados já formatados para as tabelas (nomes de província, curso, taxas). */
  @Column(name = "preview_data", nullable = false, columnDefinition = "TEXT")
  private String previewData;

  @Column(name = "bi_number", length = 13)
  private String biNumber;

  @Column(length = 9)
  private String nuit;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt;

  @Column(name = "created_by_id")
  private Long createdById;

  @Column(name = "created_by", length = 64)
  private String createdBy;

  @Column(name = "rejection_reason", columnDefinition = "TEXT")
  private String rejectionReason;

  @Column(name = "rejected_by", length = 64)
  private String rejectedBy;
}
