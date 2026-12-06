package com.openorg.hrms.employee.web;

import com.openorg.hrms.employee.dto.ResignationDtos.*;
import com.openorg.hrms.employee.service.ResignationService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import com.openorg.hrms.user.security.UserPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/resignations")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Resignation & Offboarding")
public class ResignationController {

    private final ResignationService resignationService;

    public ResignationController(ResignationService resignationService) {
        this.resignationService = resignationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResignationResponse submit(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody SubmitResignationRequest request) {
        return resignationService.submitMyResignation(principal, request);
    }

    @GetMapping("/my")
    public List<ResignationResponse> myResignations(@AuthenticationPrincipal UserPrincipal principal) {
        return resignationService.listMyResignations(principal);
    }

    @PostMapping("/{id}/withdraw")
    public ResignationResponse withdraw(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        return resignationService.withdrawMyResignation(principal, id);
    }

    @GetMapping("/queue")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER')")
    public List<ResignationResponse> reviewQueue(@AuthenticationPrincipal UserPrincipal principal) {
        return resignationService.listReviewQueue(principal);
    }

    @PostMapping("/{id}/manager-approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResignationResponse managerApprove(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) ResignationReviewRequest request) {
        return resignationService.managerApprove(principal, id, request != null ? request.comment() : null);
    }

    @PostMapping("/{id}/manager-reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResignationResponse managerReject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) ResignationReviewRequest request) {
        return resignationService.managerReject(principal, id, request != null ? request.comment() : null);
    }

    @PostMapping("/{id}/hr-approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public ResignationResponse hrApproveFinal(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) HrFinalDecisionRequest request) {
        return resignationService.hrApproveFinal(principal, id, request);
    }

    @PostMapping("/{id}/hr-reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public ResignationResponse hrReject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) ResignationReviewRequest request) {
        return resignationService.hrReject(principal, id, request != null ? request.comment() : null);
    }
}
