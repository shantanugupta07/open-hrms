package com.openorg.hrms.billing.web;

import com.openorg.hrms.billing.dto.BillingDtos.*;
import com.openorg.hrms.billing.model.InvoiceStatus;
import com.openorg.hrms.billing.service.BatchBillingService;
import com.openorg.hrms.billing.service.InvoiceService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/invoices")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Billing & Invoices")
public class InvoiceController {

    private final InvoiceService invoiceService;
    private final BatchBillingService batchBillingService;

    public InvoiceController(InvoiceService invoiceService, BatchBillingService batchBillingService) {
        this.invoiceService = invoiceService;
        this.batchBillingService = batchBillingService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE', 'MANAGER')")
    public List<InvoiceSummaryResponse> list(
            @RequestParam(required = false) UUID clientId,
            @RequestParam(required = false) InvoiceStatus status) {
        return invoiceService.listInvoices(clientId, status);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE', 'MANAGER')")
    public InvoiceDetailResponse getDetail(@PathVariable UUID id) {
        return invoiceService.getInvoiceDetail(id);
    }

    @GetMapping(value = "/{id}/html", produces = MediaType.TEXT_HTML_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE', 'MANAGER')")
    public ResponseEntity<String> getPrintableHtml(@PathVariable UUID id) {
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_HTML)
                .body(invoiceService.renderInvoiceHtml(id));
    }

    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    public InvoiceDetailResponse generate(@Valid @RequestBody GenerateInvoiceRequest request) {
        return invoiceService.generateInvoiceForClient(request);
    }

    @PostMapping("/generate-batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    public List<BatchItemResult> generateBatch(@Valid @RequestBody BatchGenerateInvoiceRequest request) {
        return batchBillingService.generateBatch(request);
    }

    @PostMapping("/{id}/send")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    public InvoiceSummaryResponse markSent(@PathVariable UUID id) {
        return invoiceService.markSent(id);
    }

    @PostMapping("/{id}/payments")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    public InvoiceDetailResponse recordPayment(
            @PathVariable UUID id,
            @Valid @RequestBody RecordPaymentRequest request) {
        return invoiceService.recordPayment(id, request);
    }
}
