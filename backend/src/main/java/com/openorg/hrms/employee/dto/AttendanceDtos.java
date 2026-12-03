package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.AttendanceLog;
import com.openorg.hrms.employee.model.AttendanceStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class AttendanceDtos {

    private AttendanceDtos() {}

    public record CheckInOutNote(
            @Size(max = 500)
            String notes) {
    }

    public record RegularizeAttendanceRequest(
            @NotNull(message = "Employee ID is required")
            UUID employeeId,

            @NotNull(message = "Work date is required")
            LocalDate workDate,

            @NotNull(message = "Check-in timestamp is required")
            Instant checkInAt,

            @NotNull(message = "Check-out timestamp is required")
            Instant checkOutAt,

            @Size(max = 500)
            String notes) {
    }

    public record AttendanceResponse(
            UUID id,
            UUID employeeId,
            String employeeCode,
            String employeeName,
            LocalDate workDate,
            Instant checkInAt,
            Instant checkOutAt,
            Integer workMinutes,
            AttendanceStatus status,
            String notes,
            String regularizedByName) {
        public static AttendanceResponse from(AttendanceLog log) {
            return new AttendanceResponse(
                    log.getId(),
                    log.getEmployee().getId(),
                    log.getEmployee().getEmployeeCode(),
                    log.getEmployee().getFullName(),
                    log.getWorkDate(),
                    log.getCheckInAt(),
                    log.getCheckOutAt(),
                    log.getWorkMinutes(),
                    log.getStatus(),
                    log.getNotes(),
                    log.getRegularizedBy() != null ? log.getRegularizedBy().getFullName() : null);
        }
    }
}
