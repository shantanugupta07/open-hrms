package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.LeaveBalance;
import com.openorg.hrms.employee.model.LeaveRequest;
import com.openorg.hrms.employee.model.LeaveStatus;
import com.openorg.hrms.employee.model.LeaveType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class LeaveDtos {

    private LeaveDtos() {}

    public record LeaveTypeResponse(
            UUID id,
            String code,
            String name,
            BigDecimal defaultAnnualAllocation,
            boolean paid) {
        public static LeaveTypeResponse from(LeaveType lt) {
            return new LeaveTypeResponse(
                    lt.getId(), lt.getCode(), lt.getName(), lt.getDefaultAnnualAllocation(), lt.isPaid());
        }
    }

    public record LeaveBalanceResponse(
            UUID id,
            UUID leaveTypeId,
            String leaveTypeCode,
            String leaveTypeName,
            boolean paid,
            int year,
            BigDecimal allocatedDays,
            BigDecimal usedDays,
            BigDecimal pendingDays,
            BigDecimal availableDays) {
        public static LeaveBalanceResponse from(LeaveBalance b) {
            return new LeaveBalanceResponse(
                    b.getId(),
                    b.getLeaveType().getId(),
                    b.getLeaveType().getCode(),
                    b.getLeaveType().getName(),
                    b.getLeaveType().isPaid(),
                    b.getYear(),
                    b.getAllocatedDays(),
                    b.getUsedDays(),
                    b.getPendingDays(),
                    b.getAvailableDays());
        }
    }

    public record ApplyLeaveRequest(
            @NotNull(message = "Leave type is required")
            UUID leaveTypeId,

            @NotNull(message = "Start date is required")
            LocalDate startDate,

            @NotNull(message = "End date is required")
            LocalDate endDate,

            @Size(max = 500)
            String reason) {
    }

    public record ReviewLeaveRequest(
            @Size(max = 500)
            String comment) {
    }

    public record LeaveRequestResponse(
            UUID id,
            UUID employeeId,
            String employeeCode,
            String employeeName,
            UUID leaveTypeId,
            String leaveTypeCode,
            String leaveTypeName,
            LocalDate startDate,
            LocalDate endDate,
            BigDecimal totalDays,
            String reason,
            LeaveStatus status,
            String reviewerName,
            String reviewComment,
            Instant reviewedAt,
            Instant createdAt) {
        public static LeaveRequestResponse from(LeaveRequest lr) {
            return new LeaveRequestResponse(
                    lr.getId(),
                    lr.getEmployee().getId(),
                    lr.getEmployee().getEmployeeCode(),
                    lr.getEmployee().getFullName(),
                    lr.getLeaveType().getId(),
                    lr.getLeaveType().getCode(),
                    lr.getLeaveType().getName(),
                    lr.getStartDate(),
                    lr.getEndDate(),
                    lr.getTotalDays(),
                    lr.getReason(),
                    lr.getStatus(),
                    lr.getReviewer() != null ? lr.getReviewer().getFullName() : null,
                    lr.getReviewComment(),
                    lr.getReviewedAt(),
                    lr.getCreatedAt());
        }
    }
}
