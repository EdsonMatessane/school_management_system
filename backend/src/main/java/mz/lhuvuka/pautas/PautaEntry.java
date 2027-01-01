package mz.lhuvuka.pautas;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import mz.lhuvuka.assessments.GradeModels;
import mz.lhuvuka.courses.Course;
import mz.lhuvuka.students.Student;

@Entity
@Table(
    name = "pauta_entries",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_pauta_entries_student_year_course",
        columnNames = {"student_id", "academic_year", "course_id"}))
@Getter
@Setter
@NoArgsConstructor
public class PautaEntry {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "student_id", nullable = false)
  private Student student;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "course_id", nullable = false)
  private Course course;

  @Column(name = "academic_year", nullable = false)
  private int academicYear;

  @Column(precision = 4, scale = 2)
  private BigDecimal t1;

  @Column(precision = 4, scale = 2)
  private BigDecimal t2;

  @Column(precision = 4, scale = 2)
  private BigDecimal t3;

  @Column(precision = 4, scale = 2)
  private BigDecimal t4;

  @Column(precision = 4, scale = 2)
  private BigDecimal t5;

  @Column(precision = 4, scale = 2)
  private BigDecimal t6;

  @Column
  private Integer frequency;

  @Column(precision = 4, scale = 2)
  private BigDecimal exam1;

  @Column(precision = 4, scale = 2)
  private BigDecimal exam2;

  @Column(name = "work_grade", precision = 4, scale = 2)
  private BigDecimal work;

  @Column(name = "final_average")
  private Integer finalAverage;

  @Column(nullable = false, length = 10)
  private String result;

  @Column(nullable = false, length = 30, columnDefinition = "varchar(30) not null default 'STANDARD'")
  private String model = GradeModels.STANDARD;

  /** Notas e valores calculados dos modelos que não são o padrão (JSON). */
  @Column(columnDefinition = "text")
  private String details;

  /** DRAFT (por concluir), PENDING (aguarda aprovação), APPROVED ou REJECTED. */
  @Column(nullable = false, length = 10, columnDefinition = "varchar(10) not null default 'APPROVED'")
  private String status = "APPROVED";

  @Column(name = "approved_at")
  private java.time.Instant approvedAt;

  @Column(name = "approved_by", length = 40)
  private String approvedBy;

  @Column(name = "registered_by_staff_id")
  private Long registeredByStaffId;

  @Column(name = "rejection_reason", columnDefinition = "text")
  private String rejectionReason;

  @Column(name = "rejected_at")
  private Instant rejectedAt;

  @Column(name = "rejected_by", length = 40)
  private String rejectedBy;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @PrePersist
  private void setCreatedAtIfMissing() {
    if (createdAt == null) {
      createdAt = Instant.now();
    }
  }
}
