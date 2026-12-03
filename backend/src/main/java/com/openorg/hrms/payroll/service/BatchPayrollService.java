package com.openorg.hrms.payroll.service;

import com.openorg.hrms.payroll.dto.PayrollDtos.PayslipBatchItemResult;
import com.openorg.hrms.payroll.dto.PayrollDtos.PayslipResponse;
import com.openorg.hrms.payroll.model.SalaryStructure;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

/**
 * Concurrent monthly payslip batch generator using bounded batchExecutor.
 * Each employee runs in an isolated REQUIRES_NEW transaction returning a structured PayslipBatchItemResult.
 */
@Service
public class BatchPayrollService {

    private static final Logger log = LoggerFactory.getLogger(BatchPayrollService.class);

    private final PayrollService payrollService;
    private final Executor batchExecutor;

    public BatchPayrollService(
            PayrollService payrollService,
            @Qualifier("batchExecutor") Executor batchExecutor) {
        this.payrollService = payrollService;
        this.batchExecutor = batchExecutor;
    }

    public List<PayslipBatchItemResult> runMonthlyBatch(int year, int month) {
        List<SalaryStructure> activeStructures = payrollService.findActiveStructures();

        List<CompletableFuture<PayslipBatchItemResult>> futures = activeStructures.stream()
                .map(s -> CompletableFuture.supplyAsync(
                        () -> processEmployee(s, year, month), batchExecutor))
                .toList();

        return futures.stream()
                .map(CompletableFuture::join)
                .toList();
    }

    private PayslipBatchItemResult processEmployee(SalaryStructure s, int year, int month) {
        try {
            PayslipResponse created = payrollService.generatePayslipForStructure(s.getId(), year, month);
            return new PayslipBatchItemResult(
                    created.employeeId(),
                    created.employeeName(),
                    "CREATED",
                    created.id(),
                    created.netPay(),
                    "Generated payslip for " + year + "-" + String.format("%02d", month));
        } catch (ConflictException | BusinessRuleException ex) {
            return new PayslipBatchItemResult(
                    s.getEmployee().getId(),
                    s.getEmployee().getFullName(),
                    "SKIPPED",
                    null,
                    null,
                    ex.getMessage());
        } catch (Exception ex) {
            log.error("Batch payslip generation failed for employee {}", s.getEmployee().getEmployeeCode(), ex);
            return new PayslipBatchItemResult(
                    s.getEmployee().getId(),
                    s.getEmployee().getFullName(),
                    "FAILED",
                    null,
                    null,
                    ex.getMessage());
        }
    }
}
