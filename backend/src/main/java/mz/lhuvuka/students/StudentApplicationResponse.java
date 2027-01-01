package mz.lhuvuka.students;

import java.util.List;

public record StudentApplicationResponse(
    Long applicationId,
    String status,
    String rejectionReason,
    String rejectedBy,
    String rejectedByName,
    String createdBy,
    /** Falso para quem inscreveu: não pode aprovar nem rejeitar a própria inscrição. */
    boolean canDecide,
    List<Long> extraCourseIds,
    StudentManagementResponse student) {}
