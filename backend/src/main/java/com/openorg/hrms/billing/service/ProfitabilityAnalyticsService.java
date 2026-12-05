package com.openorg.hrms.billing.service;

import com.openorg.hrms.billing.dto.AnalyticsDtos.*;
import com.openorg.hrms.billing.model.Invoice;
import com.openorg.hrms.billing.model.InvoiceLineItem;
import com.openorg.hrms.billing.model.InvoiceStatus;
import com.openorg.hrms.billing.repository.InvoiceRepository;
import com.openorg.hrms.payroll.service.PayrollService;
import com.openorg.hrms.project.model.*;
import com.openorg.hrms.project.service.ProjectService;
import com.openorg.hrms.project.service.TimesheetService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.function.BiFunction;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Real-Time Project & Client Profitability (Margin Engine).
 * Unites Payroll salary structures, Timesheet hours, Project rate cards, and Invoices
 * to calculate live Accrued Revenue, Delivery Payroll Cost, Gross Profit, and Margin %.
 */
@Service
public class ProfitabilityAnalyticsService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal HEALTHY_MARGIN_THRESHOLD = new BigDecimal("40.0");
    private static final BigDecimal WATCH_MARGIN_THRESHOLD = new BigDecimal("20.0");

    private final TimesheetService timesheetService;
    private final ProjectService projectService;
    private final PayrollService payrollService;
    private final InvoiceRepository invoiceRepository;
    private final BigDecimal monthlyWorkHours;

    public ProfitabilityAnalyticsService(
            TimesheetService timesheetService,
            ProjectService projectService,
            PayrollService payrollService,
            InvoiceRepository invoiceRepository,
            @Value("${app.analytics.monthly-work-hours:160}") BigDecimal monthlyWorkHours) {
        this.timesheetService = timesheetService;
        this.projectService = projectService;
        this.payrollService = payrollService;
        this.invoiceRepository = invoiceRepository;
        this.monthlyWorkHours = (monthlyWorkHours != null && monthlyWorkHours.compareTo(BigDecimal.ZERO) > 0)
                ? monthlyWorkHours
                : new BigDecimal("160");
    }

    @Transactional(readOnly = true)
    public ProfitabilityOverview getProfitability(LocalDate from, LocalDate to) {
        LocalDate end = (to != null) ? to : LocalDate.now(ZoneOffset.UTC);
        LocalDate start = (from != null) ? from : end.withDayOfMonth(1);

        List<TimesheetEntry> entries = timesheetService.findEntriesInDateRange(start, end);
        Map<UUID, BigDecimal> monthlyGrossByEmployee = payrollService.getActiveMonthlyGrossByEmployeeId();
        List<Invoice> invoices = invoiceRepository.findAllByOrderByIssueDateDescCreatedAtDesc();

        // Cache allocation lookups per (projectId, employeeId) within this request
        Map<String, BigDecimal> rateCache = new HashMap<>();
        BiFunction<Project, UUID, BigDecimal> rateResolver = (project, employeeId) -> {
            String key = project.getId() + ":" + employeeId;
            return rateCache.computeIfAbsent(key, k -> {
                ProjectAllocation alloc = projectService.findAllocationOrNull(project.getId(), employeeId);
                return projectService.resolveEffectiveHourlyRate(project, alloc);
            });
        };

        return computeProfitability(start, end, entries, monthlyGrossByEmployee, invoices, rateResolver, monthlyWorkHours);
    }

    public ProfitabilityOverview computeProfitability(
            LocalDate from,
            LocalDate to,
            List<TimesheetEntry> rawEntries,
            Map<UUID, BigDecimal> monthlyGrossByEmployee,
            List<Invoice> invoices,
            BiFunction<Project, UUID, BigDecimal> rateResolver,
            BigDecimal workHoursBasis) {

        // Exclude REJECTED entries from cost & revenue calculations
        List<TimesheetEntry> entries = rawEntries.stream()
                .filter(e -> e.getStatus() != TimesheetStatus.REJECTED)
                .toList();

        // Count distinct active employees in this period who have no active SalaryStructure
        Set<UUID> employeesMissingSalary = entries.stream()
                .map(e -> e.getEmployee().getId())
                .filter(empId -> !monthlyGrossByEmployee.containsKey(empId))
                .collect(Collectors.toSet());

        // Aggregate non-void invoiced line totals per project overlapping [from, to]
        Map<UUID, BigDecimal> invoicedByProject = new HashMap<>();
        for (Invoice inv : invoices) {
            if (inv.getStatus() == InvoiceStatus.VOID) {
                continue;
            }
            boolean overlaps = !inv.getPeriodEnd().isBefore(from) && !inv.getPeriodStart().isAfter(to);
            if (!overlaps) {
                continue;
            }
            for (InvoiceLineItem item : inv.getLineItems()) {
                UUID projectId = item.getProject().getId();
                invoicedByProject.merge(projectId, item.getLineTotal(), BigDecimal::add);
            }
        }

        // Group timesheet entries by project
        Map<UUID, List<TimesheetEntry>> entriesByProject = entries.stream()
                .collect(Collectors.groupingBy(e -> e.getProject().getId(), LinkedHashMap::new, Collectors.toList()));

        List<ProjectProfitability> projectRows = new ArrayList<>();
        Map<UUID, ClientAccumulator> clientMap = new LinkedHashMap<>();

        for (Map.Entry<UUID, List<TimesheetEntry>> group : entriesByProject.entrySet()) {
            List<TimesheetEntry> projEntries = group.getValue();
            Project project = projEntries.getFirst().getProject();
            Client client = project.getClient();

            BigDecimal billableHours = BigDecimal.ZERO;
            BigDecimal nonBillableHours = BigDecimal.ZERO;
            BigDecimal accruedRevenue = BigDecimal.ZERO;
            BigDecimal deliveryCost = BigDecimal.ZERO;

            for (TimesheetEntry entry : projEntries) {
                BigDecimal hrs = entry.getHours();
                UUID empId = entry.getEmployee().getId();

                // Internal delivery cost applies to both billable and non-billable hours on the project
                BigDecimal monthlyGross = monthlyGrossByEmployee.getOrDefault(empId, BigDecimal.ZERO);
                BigDecimal hourlyCost = monthlyGross.divide(workHoursBasis, 4, RoundingMode.HALF_UP);
                deliveryCost = deliveryCost.add(hrs.multiply(hourlyCost));

                if (entry.isBillable() && project.getProjectType() != ProjectType.NON_BILLABLE) {
                    billableHours = billableHours.add(hrs);
                    BigDecimal billRate = rateResolver.apply(project, empId);
                    if (billRate != null) {
                        accruedRevenue = accruedRevenue.add(hrs.multiply(billRate));
                    }
                } else {
                    nonBillableHours = nonBillableHours.add(hrs);
                }
            }

            billableHours = billableHours.setScale(2, RoundingMode.HALF_UP);
            nonBillableHours = nonBillableHours.setScale(2, RoundingMode.HALF_UP);
            accruedRevenue = accruedRevenue.setScale(2, RoundingMode.HALF_UP);
            deliveryCost = deliveryCost.setScale(2, RoundingMode.HALF_UP);
            BigDecimal invoicedAmount = invoicedByProject.getOrDefault(project.getId(), BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal grossProfit = accruedRevenue.subtract(deliveryCost).setScale(2, RoundingMode.HALF_UP);
            BigDecimal marginPct = computeMarginPercent(grossProfit, accruedRevenue);
            BigDecimal effectiveRate = billableHours.compareTo(BigDecimal.ZERO) > 0
                    ? accruedRevenue.divide(billableHours, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

            String health = classifyHealth(project.getProjectType(), accruedRevenue, marginPct);

            projectRows.add(new ProjectProfitability(
                    project.getId(),
                    project.getCode(),
                    project.getName(),
                    client.getId(),
                    client.getName(),
                    project.getProjectType().name(),
                    billableHours,
                    nonBillableHours,
                    accruedRevenue,
                    invoicedAmount,
                    deliveryCost,
                    grossProfit,
                    marginPct,
                    effectiveRate,
                    health));

            ClientAccumulator acc = clientMap.computeIfAbsent(
                    client.getId(),
                    id -> new ClientAccumulator(client));
            acc.projectCount++;
            acc.billableHours = acc.billableHours.add(billableHours);
            acc.accruedRevenue = acc.accruedRevenue.add(accruedRevenue);
            acc.invoicedAmount = acc.invoicedAmount.add(invoicedAmount);
            acc.deliveryCost = acc.deliveryCost.add(deliveryCost);
            if (project.getProjectType() != ProjectType.NON_BILLABLE) {
                acc.hasBillableProject = true;
            }
        }

        // Sort projects: highest revenue first, then highest cost
        projectRows.sort(Comparator.comparing(ProjectProfitability::accruedRevenue).reversed()
                .thenComparing(Comparator.comparing(ProjectProfitability::deliveryCost).reversed()));

        List<ClientProfitability> clientRows = clientMap.values().stream()
                .map(acc -> {
                    BigDecimal gp = acc.accruedRevenue.subtract(acc.deliveryCost).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal margin = computeMarginPercent(gp, acc.accruedRevenue);
                    String health = classifyHealth(
                            acc.hasBillableProject ? ProjectType.TIME_AND_MATERIALS : ProjectType.NON_BILLABLE,
                            acc.accruedRevenue,
                            margin);
                    return new ClientProfitability(
                            acc.client.getId(),
                            acc.client.getCode(),
                            acc.client.getName(),
                            acc.client.getBillingCurrency(),
                            acc.projectCount,
                            acc.billableHours.setScale(2, RoundingMode.HALF_UP),
                            acc.accruedRevenue.setScale(2, RoundingMode.HALF_UP),
                            acc.invoicedAmount.setScale(2, RoundingMode.HALF_UP),
                            acc.deliveryCost.setScale(2, RoundingMode.HALF_UP),
                            gp,
                            margin,
                            health);
                })
                .sorted(Comparator.comparing(ClientProfitability::accruedRevenue).reversed())
                .toList();

        BigDecimal totalRevenue = projectRows.stream()
                .map(ProjectProfitability::accruedRevenue)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalInvoiced = projectRows.stream()
                .map(ProjectProfitability::invoicedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalCost = projectRows.stream()
                .map(ProjectProfitability::deliveryCost)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalGrossProfit = totalRevenue.subtract(totalCost).setScale(2, RoundingMode.HALF_UP);
        BigDecimal blendedMargin = computeMarginPercent(totalGrossProfit, totalRevenue);

        return new ProfitabilityOverview(
                from,
                to,
                workHoursBasis.setScale(0, RoundingMode.HALF_UP),
                totalRevenue,
                totalInvoiced,
                totalCost,
                totalGrossProfit,
                blendedMargin,
                employeesMissingSalary.size(),
                projectRows,
                clientRows);
    }

    private BigDecimal computeMarginPercent(BigDecimal grossProfit, BigDecimal revenue) {
        if (revenue.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        }
        return grossProfit.multiply(HUNDRED).divide(revenue, 1, RoundingMode.HALF_UP);
    }

    private String classifyHealth(ProjectType projectType, BigDecimal revenue, BigDecimal marginPct) {
        if (projectType == ProjectType.NON_BILLABLE) {
            return "INTERNAL";
        }
        if (revenue.compareTo(BigDecimal.ZERO) <= 0) {
            return "AT_RISK";
        }
        if (marginPct.compareTo(HEALTHY_MARGIN_THRESHOLD) >= 0) {
            return "HEALTHY";
        }
        if (marginPct.compareTo(WATCH_MARGIN_THRESHOLD) >= 0) {
            return "WATCH";
        }
        return "AT_RISK";
    }

    private static final class ClientAccumulator {
        final Client client;
        int projectCount = 0;
        boolean hasBillableProject = false;
        BigDecimal billableHours = BigDecimal.ZERO;
        BigDecimal accruedRevenue = BigDecimal.ZERO;
        BigDecimal invoicedAmount = BigDecimal.ZERO;
        BigDecimal deliveryCost = BigDecimal.ZERO;

        ClientAccumulator(Client client) {
            this.client = client;
        }
    }
}
