package com.openorg.hrms.employee.web;

import com.openorg.hrms.employee.dto.AttendanceDtos.*;
import com.openorg.hrms.employee.service.AttendanceService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import com.openorg.hrms.user.security.UserPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/attendance")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Attendance")
public class AttendanceController {

    private final AttendanceService attendanceService;

    public AttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @PostMapping("/check-in")
    @ResponseStatus(HttpStatus.CREATED)
    public AttendanceResponse checkIn(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody(required = false) CheckInOutNote body) {
        return attendanceService.checkIn(principal, body != null ? body.notes() : null);
    }

    @PostMapping("/check-out")
    public AttendanceResponse checkOut(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody(required = false) CheckInOutNote body) {
        return attendanceService.checkOut(principal, body != null ? body.notes() : null);
    }

    @GetMapping("/my")
    public List<AttendanceResponse> getMyAttendance(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return attendanceService.getMyAttendance(principal, from, to);
    }

    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER')")
    public List<AttendanceResponse> getTeamAttendance(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return attendanceService.getTeamAttendance(principal, from, to);
    }

    @PostMapping("/regularize")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER')")
    public AttendanceResponse regularize(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RegularizeAttendanceRequest request) {
        return attendanceService.regularize(principal, request);
    }
}
