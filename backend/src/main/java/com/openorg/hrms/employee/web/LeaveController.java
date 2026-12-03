package com.openorg.hrms.employee.web;

import com.openorg.hrms.employee.dto.LeaveDtos.*;
import com.openorg.hrms.employee.service.LeaveService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import com.openorg.hrms.user.security.UserPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/leaves")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Leave Management")
public class LeaveController {

    private final LeaveService leaveService;

    public LeaveController(LeaveService leaveService) {
        this.leaveService = leaveService;
    }

    @GetMapping("/types")
    public List<LeaveTypeResponse> listTypes() {
        return leaveService.listLeaveTypes();
    }

    @GetMapping("/balances/my")
    public List<LeaveBalanceResponse> getMyBalances(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Integer year) {
        int targetYear = (year != null) ? year : LocalDate.now().getYear();
        return leaveService.getMyBalances(principal, targetYear);
    }

    @GetMapping("/my")
    public List<LeaveRequestResponse> getMyRequests(@AuthenticationPrincipal UserPrincipal principal) {
        return leaveService.getMyLeaveRequests(principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LeaveRequestResponse apply(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ApplyLeaveRequest request) {
        return leaveService.applyLeave(principal, request);
    }

    @PostMapping("/{id}/cancel")
    public LeaveRequestResponse cancel(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return leaveService.cancelLeave(principal, id);
    }

    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER')")
    public List<LeaveRequestResponse> getTeamRequests(@AuthenticationPrincipal UserPrincipal principal) {
        return leaveService.getTeamLeaveRequests(principal);
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER')")
    public LeaveRequestResponse approve(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewLeaveRequest request) {
        return leaveService.approveLeave(principal, id, request != null ? request.comment() : null);
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER')")
    public LeaveRequestResponse reject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewLeaveRequest request) {
        return leaveService.rejectLeave(principal, id, request != null ? request.comment() : null);
    }
}
