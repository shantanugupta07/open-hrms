package com.openorg.hrms.payroll.service;

import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.service.EmployeeService;
import com.openorg.hrms.payroll.dto.PayrollDtos.*;
import com.openorg.hrms.payroll.model.Payslip;
import com.openorg.hrms.payroll.model.PayslipStatus;
import com.openorg.hrms.payroll.model.SalaryStructure;
import com.openorg.hrms.payroll.repository.PayslipRepository;
import com.openorg.hrms.payroll.repository.SalaryStructureRepository;
import com.openorg.hrms.shared.event.EmployeeOffboardedEvent;
import com.openorg.hrms.shared.event.EmployeeSalaryRevisionEvent;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.security.UserPrincipal;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.context.event.EventListener;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

@Service
public class PayrollService {

    private final SalaryStructureRepository salaryStructureRepository;
    private final PayslipRepository payslipRepository;
    private final EmployeeService employeeService;

    public PayrollService(
            SalaryStructureRepository salaryStructureRepository,
            PayslipRepository payslipRepository,
            EmployeeService employeeService) {
        this.salaryStructureRepository = salaryStructureRepository;
        this.payslipRepository = payslipRepository;
        this.employeeService = employeeService;
    }

    @Transactional(readOnly = true)
    public List<SalaryStructureResponse> listStructures() {
        return salaryStructureRepository.findAll().stream()
                .sorted(Comparator.comparing(s -> s.getEmployee().getFullName(), String.CASE_INSENSITIVE_ORDER))
                .map(SalaryStructureResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public long countStructures() {
        return salaryStructureRepository.count();
    }

    @Transactional(readOnly = true)
    public List<SalaryStructure> findActiveStructures() {
        return salaryStructureRepository.findByActiveTrue();
    }

    /**
     * Cross-module read-only lookup returning each employee's active monthly gross salary
     * (base + housing + transport + other allowances) for delivery cost & profitability analytics.
     */
    @Transactional(readOnly = true)
    public Map<UUID, BigDecimal> getActiveMonthlyGrossByEmployeeId() {
        return salaryStructureRepository.findByActiveTrue().stream()
                .collect(Collectors.toMap(
                        s -> s.getEmployee().getId(),
                        s -> nonNull(s.getBaseSalary())
                                .add(nonNull(s.getHousingAllowance()))
                                .add(nonNull(s.getTransportAllowance()))
                                .add(nonNull(s.getOtherAllowances())),
                        (existing, replacement) -> replacement));
    }

    @Transactional
    public SalaryStructureResponse upsertStructure(UUID employeeId, SalaryStructureRequest req) {
        Employee emp = employeeService.findEntityById(employeeId);
        SalaryStructure s = salaryStructureRepository.findByEmployeeId(employeeId)
                .orElseGet(() -> {
                    SalaryStructure created = new SalaryStructure();
                    created.setEmployee(emp);
                    return created;
                });

        s.setCurrency(req.currency() != null && !req.currency().isBlank()
                ? req.currency().trim().toUpperCase()
                : "USD");
        s.setBaseSalary(nonNull(req.baseSalary()));
        s.setHousingAllowance(nonNull(req.housingAllowance()));
        s.setTransportAllowance(nonNull(req.transportAllowance()));
        s.setOtherAllowances(nonNull(req.otherAllowances()));
        s.setTaxDeductionPercent(nonNull(req.taxDeductionPercent()));
        s.setOtherDeductions(nonNull(req.otherDeductions()));
        s.setEffectiveFrom(req.effectiveFrom());
        s.setActive(req.active() == null || req.active());

        return SalaryStructureResponse.from(salaryStructureRepository.save(s));
    }

    @EventListener
    @Transactional
    public void onEmployeeSalaryRevision(EmployeeSalaryRevisionEvent event) {
        Employee emp = employeeService.findEntityById(event.getEmployeeId());
        SalaryStructure s = salaryStructureRepository.findByEmployeeId(emp.getId())
                .orElseGet(() -> {
                    SalaryStructure created = new SalaryStructure();
                    created.setEmployee(emp);
                    created.setCurrency("USD");
                    created.setActive(true);
                    return created;
                });
        if (s.getId() != null) {
            event.setPreviousBaseSalary(s.getBaseSalary());
        }
        s.setBaseSalary(nonNull(event.getNewBaseSalary()));
        s.setEffectiveFrom(event.getEffectiveDate());
        salaryStructureRepository.save(s);
    }

    @EventListener
    @Transactional
    public void onEmployeeOffboarded(EmployeeOffboardedEvent event) {
        salaryStructureRepository.findByEmployeeId(event.getEmployeeId()).ifPresent(s -> {
            s.setActive(false);
            salaryStructureRepository.save(s);
        });
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public PayslipResponse generatePayslipForStructure(UUID salaryStructureId, int year, int month) {
        if (month < 1 || month > 12) {
            throw new BusinessRuleException("Pay month must be between 1 and 12.");
        }
        SalaryStructure s = salaryStructureRepository.findById(salaryStructureId)
                .orElseThrow(() -> new ResourceNotFoundException("Salary structure not found: " + salaryStructureId));

        if (payslipRepository.existsByEmployeeIdAndPayYearAndPayMonth(s.getEmployee().getId(), year, month)) {
            throw new ConflictException(
                    "Payslip already generated for " + s.getEmployee().getFullName() + " for " + year + "-" + month);
        }

        Payslip computed = computePayslip(s, year, month);
        return PayslipResponse.from(payslipRepository.save(computed));
    }

    public Payslip computePayslip(SalaryStructure s, int year, int month) {
        BigDecimal gross = nonNull(s.getBaseSalary())
                .add(nonNull(s.getHousingAllowance()))
                .add(nonNull(s.getTransportAllowance()))
                .add(nonNull(s.getOtherAllowances()))
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal tax = gross.multiply(nonNull(s.getTaxDeductionPercent()))
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal otherDed = nonNull(s.getOtherDeductions()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalDed = tax.add(otherDed).setScale(2, RoundingMode.HALF_UP);
        BigDecimal net = gross.subtract(totalDed).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        Payslip p = new Payslip();
        p.setEmployee(s.getEmployee());
        p.setPayYear(year);
        p.setPayMonth(month);
        p.setCurrency(s.getCurrency());
        p.setGrossPay(gross);
        p.setTaxDeduction(tax);
        p.setOtherDeductions(otherDed);
        p.setTotalDeductions(totalDed);
        p.setNetPay(net);
        p.setStatus(PayslipStatus.GENERATED);
        return p;
    }

    @Transactional(readOnly = true)
    public List<PayslipResponse> listAllPayslips(Integer year, Integer month) {
        return payslipRepository.findAllByOrderByPayYearDescPayMonthDescCreatedAtDesc().stream()
                .filter(p -> year == null || p.getPayYear() == year)
                .filter(p -> month == null || p.getPayMonth() == month)
                .map(PayslipResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PayslipResponse> listMyPayslips(UserPrincipal principal) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        return payslipRepository.findByEmployeeIdOrderByPayYearDescPayMonthDesc(emp.getId()).stream()
                .map(PayslipResponse::from)
                .toList();
    }

    @Transactional
    public PayslipResponse markPaid(UUID payslipId) {
        Payslip p = payslipRepository.findById(payslipId)
                .orElseThrow(() -> new ResourceNotFoundException("Payslip not found: " + payslipId));
        if (p.getStatus() == PayslipStatus.PAID) {
            throw new BusinessRuleException("Payslip is already marked as PAID.");
        }
        p.setStatus(PayslipStatus.PAID);
        p.setPaidAt(Instant.now());
        return PayslipResponse.from(payslipRepository.save(p));
    }

    @Transactional(readOnly = true)
    public String renderPayslipHtml(UUID payslipId, UserPrincipal principal) {
        Payslip p = payslipRepository.findById(payslipId)
                .orElseThrow(() -> new ResourceNotFoundException("Payslip not found: " + payslipId));

        boolean isPrivileged = principal.getRoleNames().contains("ADMIN")
                || principal.getRoleNames().contains("FINANCE")
                || principal.getRoleNames().contains("HR");
        if (!isPrivileged) {
            Employee me = employeeService.findEntityByUserId(principal.getId());
            if (!p.getEmployee().getId().equals(me.getId())) {
                throw new AccessDeniedException("You can only view your own payslips.");
            }
        }

        return """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="UTF-8"/>
                  <title>Payslip %d-%02d — %s</title>
                  <style>
                    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 40px; }
                    .box { max-width: 640px; margin: auto; border: 1px solid #cbd5e1; border-radius: 12px; padding: 28px; }
                    .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
                    .net { border-top: 2px solid #0f172a; font-size: 18px; font-weight: 700; margin-top: 12px; padding-top: 12px; }
                  </style>
                </head>
                <body>
                  <div class="box">
                    <h1 style="margin:0 0 4px 0;font-size:20px;">OpenOrg HRMS — Monthly Payslip</h1>
                    <div style="color:#64748b;font-size:13px;margin-bottom:20px;">Period: %d-%02d | Status: %s</div>
                    <div class="row"><span>Employee</span><strong>%s (%s)</strong></div>
                    <div class="row"><span>Gross Pay</span><span>%s %s</span></div>
                    <div class="row"><span>Tax Deduction</span><span>-%s %s</span></div>
                    <div class="row"><span>Other Deductions</span><span>-%s %s</span></div>
                    <div class="row"><span>Total Deductions</span><span>-%s %s</span></div>
                    <div class="row net"><span>Net Pay</span><span>%s %s</span></div>
                  </div>
                </body>
                </html>
                """.formatted(
                p.getPayYear(), p.getPayMonth(), HtmlUtils.htmlEscape(p.getEmployee().getFullName()),
                p.getPayYear(), p.getPayMonth(), p.getStatus(),
                HtmlUtils.htmlEscape(p.getEmployee().getFullName()),
                HtmlUtils.htmlEscape(p.getEmployee().getEmployeeCode()),
                p.getCurrency(), p.getGrossPay(),
                p.getCurrency(), p.getTaxDeduction(),
                p.getCurrency(), p.getOtherDeductions(),
                p.getCurrency(), p.getTotalDeductions(),
                p.getCurrency(), p.getNetPay());
    }

    private BigDecimal nonNull(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }
}
