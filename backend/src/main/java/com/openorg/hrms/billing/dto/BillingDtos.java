package com.openorg.hrms.billing.dto;

import com.openorg.hrms.billing.model.Invoice;
import com.openorg.hrms.billing.model.InvoiceLineItem;
import com.openorg.hrms.billing.model.InvoicePayment;
import com.openorg.hrms.billing.model.InvoiceStatus;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class BillingDtos {

    private BillingDtos() {}

    public record GenerateInvoiceRequest(
            @NotNull(message = "Client ID is required")
            UUID clientId,

            UUID projectId,

            @NotNull(message = "Period start is required")
            LocalDate periodStart,

            @NotNull(message = "Period end is required")
            LocalDate periodEnd,

            @DecimalMin("0.00") @DecimalMax("50.00")
            BigDecimal taxRatePercent,

            @Min(1) @Max(180)
            Integer dueDays,

            @Size(max = 500)
            String notes) {
    }

    public record BatchGenerateInvoiceRequest(
            List<UUID> clientIds,

            @NotNull(message = "Period start is required")
            LocalDate periodStart,

            @NotNull(message = "Period end is required")
            LocalDate periodEnd,

            @DecimalMin("0.00") @DecimalMax("50.00")
            BigDecimal taxRatePercent,

            @Min(1) @Max(180)
            Integer dueDays) {
    }

    public record BatchItemResult(
            UUID clientId,
            String clientName,
            String status, // CREATED, SKIPPED, FAILED
            UUID invoiceId,
            String invoiceNumber,
            BigDecimal totalAmount,
            String message) {
    }

    public record RecordPaymentRequest(
            @NotNull(message = "Payment date is required")
            LocalDate paymentDate,

            @NotNull(message = "Amount is required")
            @DecimalMin(value = "0.01", message = "Payment amount must be positive")
            BigDecimal amount,

            @Size(max = 40)
            String paymentMethod,

            @Size(max = 100)
            String referenceNumber,

            @Size(max = 500)
            String notes) {
    }

    public record LineItemResponse(
            UUID id,
            UUID projectId,
            String projectCode,
            String projectName,
            UUID employeeId,
            String employeeName,
            String description,
            BigDecimal hours,
            BigDecimal hourlyRate,
            BigDecimal lineTotal) {
        public static LineItemResponse from(InvoiceLineItem item) {
            return new LineItemResponse(
                    item.getId(),
                    item.getProject().getId(),
                    item.getProject().getCode(),
                    item.getProject().getName(),
                    item.getEmployee().getId(),
                    item.getEmployee().getFullName(),
                    item.getDescription(),
                    item.getHours(),
                    item.getHourlyRate(),
                    item.getLineTotal());
        }
    }

    public record PaymentResponse(
            UUID id,
            LocalDate paymentDate,
            BigDecimal amount,
            String paymentMethod,
            String referenceNumber,
            String notes) {
        public static PaymentResponse from(InvoicePayment p) {
            return new PaymentResponse(
                    p.getId(),
                    p.getPaymentDate(),
                    p.getAmount(),
                    p.getPaymentMethod(),
                    p.getReferenceNumber(),
                    p.getNotes());
        }
    }

    public record InvoiceSummaryResponse(
            UUID id,
            String invoiceNumber,
            UUID clientId,
            String clientCode,
            String clientName,
            LocalDate periodStart,
            LocalDate periodEnd,
            LocalDate issueDate,
            LocalDate dueDate,
            String currency,
            BigDecimal subtotal,
            BigDecimal taxRatePercent,
            BigDecimal taxAmount,
            BigDecimal totalAmount,
            BigDecimal amountPaid,
            BigDecimal balanceDue,
            InvoiceStatus status) {
        public static InvoiceSummaryResponse from(Invoice inv) {
            return new InvoiceSummaryResponse(
                    inv.getId(),
                    inv.getInvoiceNumber(),
                    inv.getClient().getId(),
                    inv.getClient().getCode(),
                    inv.getClient().getName(),
                    inv.getPeriodStart(),
                    inv.getPeriodEnd(),
                    inv.getIssueDate(),
                    inv.getDueDate(),
                    inv.getCurrency(),
                    inv.getSubtotal(),
                    inv.getTaxRatePercent(),
                    inv.getTaxAmount(),
                    inv.getTotalAmount(),
                    inv.getAmountPaid(),
                    inv.getBalanceDue(),
                    inv.getStatus());
        }
    }

    public record InvoiceDetailResponse(
            InvoiceSummaryResponse summary,
            String clientContactName,
            String clientContactEmail,
            String clientBillingAddress,
            String notes,
            List<LineItemResponse> lineItems,
            List<PaymentResponse> payments) {
    }
}
