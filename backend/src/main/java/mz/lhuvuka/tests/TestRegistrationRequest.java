package mz.lhuvuka.tests;

public record TestRegistrationRequest(
    Long studentId,
    Long courseId,
    String testType) {}
