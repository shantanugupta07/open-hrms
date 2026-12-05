package com.openorg.hrms.billing.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AnalyticsDtos {

    private AnalyticsDtos() {}

    public record EmployeeUtilization(
            UUID employeeId,
            String employeeCode,
            String employeeName,
            String departmentName,
            BigDecimal billableHours,
            BigDecimal nonBillableHours,
            BigDecimal totalHours,
            BigDecimal utilizationPercent) {
    }

    public record DepartmentUtilization(
            String departmentName,
            BigDecimal billableHours,
            BigDecimal nonBillableHours,
            BigDecimal totalHours,
            BigDecimal billableRatioPercent) {
    }

    public record AgingBucket(
            String bucket,
            int invoiceCount,
            BigDecimal outstandingAmount) {
    }

    public record BillingAnalyticsOverview(
            LocalDate from,
            LocalDate to,
            BigDecimal totalInvoiced,
            BigDecimal totalCollected,
            BigDecimal totalOutstanding,
            BigDecimal orgBillableHours,
            BigDecimal orgNonBillableHours,
            BigDecimal orgUtilizationPercent,
            List<EmployeeUtilization> employeeUtilization,
            List<DepartmentUtilization> departmentUtilization,
            List<AgingBucket> invoiceAging) {
    }

    public record ProjectProfitability(
            UUID projectId,
            String projectCode,
            String projectName,
            UUID clientId,
            String clientName,
            String projectType,
            BigDecimal billableHours,
            BigDecimal nonBillableHours,
            BigDecimal accruedRevenue,
            BigDecimal invoicedAmount,
            BigDecimal deliveryCost,
            BigDecimal grossProfit,
            BigDecimal grossMarginPercent,
            BigDecimal effectiveHourlyRate,
            String healthStatus) {
    }

    public record ClientProfitability(
            UUID clientId,
            String clientCode,
            String clientName,
            String currency,
            int projectCount,
            BigDecimal billableHours,
            BigDecimal accruedRevenue,
            BigDecimal invoicedAmount,
            BigDecimal deliveryCost,
            BigDecimal grossProfit,
            BigDecimal grossMarginPercent,
            String healthStatus) {
    }

    public record ProfitabilityOverview(
            LocalDate from,
            LocalDate to,
            BigDecimal monthlyWorkHoursBasis,
            BigDecimal totalAccruedRevenue,
            BigDecimal totalInvoicedAmount,
            BigDecimal totalDeliveryCost,
            BigDecimal totalGrossProfit,
            BigDecimal blendedMarginPercent,
            int missingSalaryStructureCount,
            List<ProjectProfitability> projects,
            List<ClientProfitability> clients) {
    }
}
