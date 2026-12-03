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
}
