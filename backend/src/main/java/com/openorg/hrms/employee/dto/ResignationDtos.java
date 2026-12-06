package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.ResignationRequest;
import com.openorg.hrms.employee.model.ResignationStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class ResignationDtos {

    private ResignationDtos() {}

    public record SubmitResignationRequest(
            @NotNull(message = "Requested last working date is required")
            LocalDate requestedLastWorkingDate,

            @NotBlank(message = "Resignation reason is required")
            @Size(max = 1000, message = "Reason must not exceed 1000 characters")
            String reason) {
    }

    public record ResignationReviewRequest(
            @Size(max = 500, message = "Comment must not exceed 500 characters")
            String comment) {
    }

    public record HrFinalDecisionRequest(
            LocalDate finalLastWorkingDate,

            @Size(max = 500, message = "Comment must not exceed 500 characters")
            String comment) {
    }

    public record ResignationResponse(
            UUID id,
            UUID employeeId,
            String employeeCode,
            String employeeName,
            String workEmail,
            String departmentName,
            String designationTitle,
            UUID reportingManagerId,
            String reportingManagerName,
            LocalDate requestedLastWorkingDate,
            LocalDate finalLastWorkingDate,
            String reason,
            ResignationStatus status,
            String managerReviewerName,
            String managerComment,
            Instant managerReviewedAt,
            String hrReviewerName,
            String hrComment,
            Instant hrReviewedAt,
            Instant createdAt) {

        public static ResignationResponse from(ResignationRequest r) {
            Employee emp = r.getEmployee();
            return new ResignationResponse(
                    r.getId(),
                    emp.getId(),
                    emp.getEmployeeCode(),
                    emp.getFullName(),
                    emp.getWorkEmail(),
                    emp.getDepartment() != null ? emp.getDepartment().getName() : null,
                    emp.getDesignation() != null ? emp.getDesignation().getTitle() : null,
                    emp.getReportingManager() != null ? emp.getReportingManager().getId() : null,
                    emp.getReportingManager() != null ? emp.getReportingManager().getFullName() : null,
                    r.getRequestedLastWorkingDate(),
                    r.getFinalLastWorkingDate(),
                    r.getReason(),
                    r.getStatus(),
                    r.getManagerReviewer() != null ? r.getManagerReviewer().getFullName() : null,
                    r.getManagerComment(),
                    r.getManagerReviewedAt(),
                    r.getHrReviewer() != null ? r.getHrReviewer().getFullName() : null,
                    r.getHrComment(),
                    r.getHrReviewedAt(),
                    r.getCreatedAt());
        }
    }
}
