package com.openorg.hrms.project.web;

import com.openorg.hrms.project.dto.TimesheetDtos.*;
import com.openorg.hrms.project.model.TimesheetStatus;
import com.openorg.hrms.project.service.TimesheetService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import com.openorg.hrms.user.security.UserPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/timesheets")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Timesheets")
public class TimesheetController {

    private final TimesheetService timesheetService;

    public TimesheetController(TimesheetService timesheetService) {
        this.timesheetService = timesheetService;
    }

    @GetMapping("/my")
    public WeeklySummary getMyWeek(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart) {
        return timesheetService.getMyWeeklyTimesheet(principal, weekStart);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TimesheetEntryResponse create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody TimesheetEntryRequest request) {
        return timesheetService.createEntry(principal, request);
    }

    @PutMapping("/{id}")
    public TimesheetEntryResponse update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody TimesheetEntryRequest request) {
        return timesheetService.updateEntry(principal, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        timesheetService.deleteEntry(principal, id);
    }

    @PostMapping("/submit-week")
    public List<TimesheetEntryResponse> submitWeek(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart) {
        return timesheetService.submitWeek(principal, weekStart);
    }

    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE', 'HR')")
    public List<TimesheetEntryResponse> getTeamTimesheets(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) TimesheetStatus status) {
        return timesheetService.getTeamTimesheets(principal, status);
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TimesheetEntryResponse approve(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewTimesheetRequest request) {
        return timesheetService.approve(principal, id, request != null ? request.comment() : null);
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TimesheetEntryResponse reject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewTimesheetRequest request) {
        return timesheetService.reject(principal, id, request != null ? request.comment() : null);
    }
}
