package com.openorg.hrms.payroll.web;

import com.openorg.hrms.payroll.dto.PayrollDtos.*;
import com.openorg.hrms.payroll.service.BatchPayrollService;
import com.openorg.hrms.payroll.service.PayrollService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import com.openorg.hrms.user.security.UserPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/payroll")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Payroll (v2)")
public class PayrollController {

    private final PayrollService payrollService;
    private final BatchPayrollService batchPayrollService;

    public PayrollController(PayrollService payrollService, BatchPayrollService batchPayrollService) {
        this.payrollService = payrollService;
        this.batchPayrollService = batchPayrollService;
    }

    @GetMapping("/structures")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'FINANCE')")
    public List<SalaryStructureResponse> listStructures() {
        return payrollService.listStructures();
    }

    @PutMapping("/structures/{employeeId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'FINANCE')")
    public SalaryStructureResponse upsertStructure(
            @PathVariable UUID employeeId,
            @Valid @RequestBody SalaryStructureRequest request) {
        return payrollService.upsertStructure(employeeId, request);
    }

    @PostMapping("/run-batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    public List<PayslipBatchItemResult> runMonthlyBatch(
            @RequestParam int year,
            @RequestParam int month) {
        return batchPayrollService.runMonthlyBatch(year, month);
    }

    @GetMapping("/payslips")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'FINANCE')")
    public List<PayslipResponse> listAllPayslips(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        return payrollService.listAllPayslips(year, month);
    }

    @GetMapping("/payslips/my")
    public List<PayslipResponse> listMyPayslips(@AuthenticationPrincipal UserPrincipal principal) {
        return payrollService.listMyPayslips(principal);
    }

    @PostMapping("/payslips/{id}/mark-paid")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    public PayslipResponse markPaid(@PathVariable UUID id) {
        return payrollService.markPaid(id);
    }

    @GetMapping(value = "/payslips/{id}/html", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> getPrintableHtml(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_HTML)
                .body(payrollService.renderPayslipHtml(id, principal));
    }
}
