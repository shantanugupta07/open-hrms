package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.EmployeeJobChange;
import com.openorg.hrms.employee.model.JobChangeType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class JobChangeDtos {

    private JobChangeDtos() {}

    public record PromoteDemoteRequest(
            @NotNull(message = "Change type is required")
            JobChangeType changeType,

            UUID newDesignationId,
            UUID newDepartmentId,
            UUID newReportingManagerId,

            @DecimalMin(value = "0.00", message = "Base salary cannot be negative")
            BigDecimal newBaseSalary,

            @NotNull(message = "Effective date is required")
            LocalDate effectiveDate,

            @Size(max = 500)
            String reason) {
    }

    public record JobChangeResponse(
            UUID id,
            UUID employeeId,
            String employeeName,
            JobChangeType changeType,
            UUID previousDesignationId,
            String previousDesignationTitle,
            UUID newDesignationId,
            String newDesignationTitle,
            UUID previousDepartmentId,
            String previousDepartmentName,
            UUID newDepartmentId,
            String newDepartmentName,
            BigDecimal previousBaseSalary,
            BigDecimal newBaseSalary,
            LocalDate effectiveDate,
            String reason,
            String recordedBy,
            Instant createdAt) {

        public static JobChangeResponse from(EmployeeJobChange jc) {
            return new JobChangeResponse(
                    jc.getId(),
                    jc.getEmployee().getId(),
                    jc.getEmployee().getFullName(),
                    jc.getChangeType(),
                    jc.getPreviousDesignation() != null ? jc.getPreviousDesignation().getId() : null,
                    jc.getPreviousDesignation() != null ? jc.getPreviousDesignation().getTitle() : null,
                    jc.getNewDesignation() != null ? jc.getNewDesignation().getId() : null,
                    jc.getNewDesignation() != null ? jc.getNewDesignation().getTitle() : null,
                    jc.getPreviousDepartment() != null ? jc.getPreviousDepartment().getId() : null,
                    jc.getPreviousDepartment() != null ? jc.getPreviousDepartment().getName() : null,
                    jc.getNewDepartment() != null ? jc.getNewDepartment().getId() : null,
                    jc.getNewDepartment() != null ? jc.getNewDepartment().getName() : null,
                    jc.getPreviousBaseSalary(),
                    jc.getNewBaseSalary(),
                    jc.getEffectiveDate(),
                    jc.getReason(),
                    jc.getCreatedBy(),
                    jc.getCreatedAt());
        }
    }
}
