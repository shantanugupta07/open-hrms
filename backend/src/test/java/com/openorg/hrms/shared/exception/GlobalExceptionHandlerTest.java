package com.openorg.hrms.shared.exception;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.mock.web.MockHttpServletRequest;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void handleNotFoundReturns404ProblemDetail() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/employees/123");

        ProblemDetail problem = handler.handleNotFound(
                new ResourceNotFoundException("Employee 123 not found"), request);

        assertThat(problem.getStatus()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(problem.getTitle()).isEqualTo("Resource Not Found");
        assertThat(problem.getDetail()).isEqualTo("Employee 123 not found");
        assertThat(problem.getInstance().toString()).isEqualTo("/api/v1/employees/123");
        assertThat(problem.getProperties()).containsKey("timestamp");
    }

    @Test
    void handleBusinessRuleReturns422ProblemDetail() {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/leaves");

        ProblemDetail problem = handler.handleBusinessRule(
                new BusinessRuleException("Insufficient leave balance"), request);

        assertThat(problem.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY.value());
        assertThat(problem.getTitle()).isEqualTo("Business Rule Violation");
        assertThat(problem.getDetail()).isEqualTo("Insufficient leave balance");
    }

    @Test
    void handleConflictReturns409ProblemDetail() {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/users");

        ProblemDetail problem = handler.handleConflict(
                new ConflictException("Email already registered"), request);

        assertThat(problem.getStatus()).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(problem.getTitle()).isEqualTo("Conflict");
        assertThat(problem.getDetail()).isEqualTo("Email already registered");
    }
}
