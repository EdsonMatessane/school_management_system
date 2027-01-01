package mz.lhuvuka.exams;

public record ExamRegistrationRequest(
    Long studentId,
    Long courseId,
    String examType) {}
