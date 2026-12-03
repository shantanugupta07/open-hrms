package com.openorg.hrms.payroll.dto;

import com.openorg.hrms.payroll.model.Payslip;
import com.openorg.hrms.payroll.model.PayslipStatus;
import com.openorg.hrms.payroll.model.SalaryStructure;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class PayrollDtos {

    private PayrollDtos() {}

    public record SalaryStructureRequest(
            @Size(max = 10) String currency,
            @NotNull @DecimalMin("0.00") BigDecimal baseSalary,
            @DecimalMin("0.00") BigDecimal housingAllowance,
            @DecimalMin("0.00") BigDecimal transportAllowance,
            @DecimalMin("0.00") BigDecimal otherAllowances,
            @DecimalMin("0.00") @DecimalMax("60.00") BigDecimal taxDeductionPercent,
            @DecimalMin("0.00") BigDecimal otherDeductions,
            @NotNull LocalDate effectiveFrom,
            Boolean active) {
    }

    public record SalaryStructureResponse(
            UUID id,
            UUID employeeId,
            String employeeCode,
            String employeeName,
            String currency,
            BigDecimal baseSalary,
            BigDecimal housingAllowance,
            BigDecimal transportAllowance,
            BigDecimal otherAllowances,
            BigDecimal taxDeductionPercent,
            BigDecimal otherDeductions,
            LocalDate effectiveFrom,
            boolean active) {
        public static SalaryStructureResponse from(SalaryStructure s) {
            return new SalaryStructureResponse(
                    s.getId(),
                    s.getEmployee().getId(),
                    s.getEmployee().getEmployeeCode(),
                    s.getEmployee().getFullName(),
                    s.getCurrency(),
                    s.getBaseSalary(),
                    s.getHousingAllowance(),
                    s.getTransportAllowance(),
                    s.getOtherAllowances(),
                    s.getTaxDeductionPercent(),
                    s.getOtherDeductions(),
                    s.getEffectiveFrom(),
                    s.isActive());
        }
    }

    public record PayslipResponse(
            UUID id,
            UUID employeeId,
            String employeeCode,
            String employeeName,
            int payYear,
            int payMonth,
            String currency,
            BigDecimal grossPay,
            BigDecimal taxDeduction,
            BigDecimal otherDeductions,
            BigDecimal totalDeductions,
            BigDecimal netPay,
            PayslipStatus status,
            Instant paidAt) {
        public static PayslipResponse from(Payslip p) {
            return new PayslipResponse(
                    p.getId(),
                    p.getEmployee().getId(),
                    p.getEmployee().getEmployeeCode(),
                    p.getEmployee().getFullName(),
                    p.getPayYear(),
                    p.getPayMonth(),
                    p.getCurrency(),
                    p.getGrossPay(),
                    p.getTaxDeduction(),
                    p.getOtherDeductions(),
                    p.getTotalDeductions(),
                    p.getNetPay(),
                    p.getStatus(),
                    p.getPaidAt());
        }
    }

    public record PayslipBatchItemResult(
            UUID employeeId,
            String employeeName,
            String status, // CREATED, SKIPPED, FAILED
            UUID payslipId,
            BigDecimal netPay,
            String message) {
    }
}
