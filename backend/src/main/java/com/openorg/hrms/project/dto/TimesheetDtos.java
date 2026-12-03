package com.openorg.hrms.project.dto;

import com.openorg.hrms.project.model.TimesheetEntry;
import com.openorg.hrms.project.model.TimesheetStatus;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class TimesheetDtos {

    private TimesheetDtos() {}

    public record TimesheetEntryRequest(
            @NotNull(message = "Project is required")
            UUID projectId,

            @NotNull(message = "Work date is required")
            LocalDate workDate,

            @NotBlank(message = "Task summary is required")
            @Size(max = 500)
            String taskSummary,

            @NotNull(message = "Hours are required")
            @DecimalMin(value = "0.25", message = "Hours must be at least 0.25")
            @DecimalMax(value = "24.00", message = "Hours cannot exceed 24")
            BigDecimal hours,

            Boolean billable) {
    }

    public record ReviewTimesheetRequest(
            @Size(max = 500)
            String comment) {
    }

    public record TimesheetEntryResponse(
            UUID id,
            UUID employeeId,
            String employeeCode,
            String employeeName,
            UUID projectId,
            String projectCode,
            String projectName,
            String clientName,
            LocalDate workDate,
            String taskSummary,
            BigDecimal hours,
            boolean billable,
            TimesheetStatus status,
            String reviewerName,
            String reviewComment,
            Instant reviewedAt) {
        public static TimesheetEntryResponse from(TimesheetEntry e) {
            return new TimesheetEntryResponse(
                    e.getId(),
                    e.getEmployee().getId(),
                    e.getEmployee().getEmployeeCode(),
                    e.getEmployee().getFullName(),
                    e.getProject().getId(),
                    e.getProject().getCode(),
                    e.getProject().getName(),
                    e.getProject().getClient().getName(),
                    e.getWorkDate(),
                    e.getTaskSummary(),
                    e.getHours(),
                    e.isBillable(),
                    e.getStatus(),
                    e.getReviewer() != null ? e.getReviewer().getFullName() : null,
                    e.getReviewComment(),
                    e.getReviewedAt());
        }
    }

    public record WeeklySummary(
            LocalDate weekStart,
            LocalDate weekEnd,
            BigDecimal totalHours,
            BigDecimal billableHours,
            BigDecimal nonBillableHours,
            BigDecimal billableRatioPercent,
            List<TimesheetEntryResponse> entries) {
    }
}
