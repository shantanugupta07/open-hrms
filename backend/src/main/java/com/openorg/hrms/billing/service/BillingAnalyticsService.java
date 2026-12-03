package com.openorg.hrms.billing.service;

import com.openorg.hrms.billing.dto.AnalyticsDtos.*;
import com.openorg.hrms.billing.model.Invoice;
import com.openorg.hrms.billing.model.InvoiceStatus;
import com.openorg.hrms.billing.repository.InvoiceRepository;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.project.model.TimesheetEntry;
import com.openorg.hrms.project.service.TimesheetService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BillingAnalyticsService {

    private final TimesheetService timesheetService;
    private final InvoiceRepository invoiceRepository;

    public BillingAnalyticsService(TimesheetService timesheetService, InvoiceRepository invoiceRepository) {
        this.timesheetService = timesheetService;
        this.invoiceRepository = invoiceRepository;
    }

    @Transactional(readOnly = true)
    public BillingAnalyticsOverview getOverview(LocalDate from, LocalDate to) {
        LocalDate end = (to != null) ? to : LocalDate.now(ZoneOffset.UTC);
        LocalDate start = (from != null) ? from : end.withDayOfMonth(1);

        List<TimesheetEntry> entries = timesheetService.findEntriesInDateRange(start, end);
        List<Invoice> invoices = invoiceRepository.findAllByOrderByIssueDateDescCreatedAtDesc();

        return computeOverview(start, end, entries, invoices, LocalDate.now(ZoneOffset.UTC));
    }

    public BillingAnalyticsOverview computeOverview(
            LocalDate from,
            LocalDate to,
            List<TimesheetEntry> entries,
            List<Invoice> invoices,
            LocalDate today) {

        // Single-pass org-wide partitioningBy(TimesheetEntry::isBillable)
        Map<Boolean, BigDecimal> orgPartition = partitionBillableHours(entries);
        BigDecimal orgBillable = orgPartition.getOrDefault(Boolean.TRUE, BigDecimal.ZERO);
        BigDecimal orgNonBillable = orgPartition.getOrDefault(Boolean.FALSE, BigDecimal.ZERO);
        BigDecimal orgUtil = computeRatio(orgBillable, orgBillable.add(orgNonBillable));

        // Per-employee utilization via Streams groupingBy + partitioningBy
        List<EmployeeUtilization> empUtil = entries.stream()
                .collect(Collectors.groupingBy(e -> e.getEmployee().getId()))
                .values().stream()
                .map(empEntries -> {
                    Employee emp = empEntries.getFirst().getEmployee();
                    Map<Boolean, BigDecimal> part = partitionBillableHours(empEntries);
                    BigDecimal b = part.getOrDefault(Boolean.TRUE, BigDecimal.ZERO);
                    BigDecimal nb = part.getOrDefault(Boolean.FALSE, BigDecimal.ZERO);
                    BigDecimal tot = b.add(nb);
                    return new EmployeeUtilization(
                            emp.getId(),
                            emp.getEmployeeCode(),
                            emp.getFullName(),
                            emp.getDepartment() != null ? emp.getDepartment().getName() : "Unassigned",
                            b, nb, tot, computeRatio(b, tot));
                })
                .sorted(Comparator.comparing(EmployeeUtilization::utilizationPercent).reversed()
                        .thenComparing(EmployeeUtilization::employeeName))
                .toList();

        // Per-department rollup
        List<DepartmentUtilization> deptUtil = entries.stream()
                .collect(Collectors.groupingBy(e -> e.getEmployee().getDepartment() != null
                        ? e.getEmployee().getDepartment().getName()
                        : "Unassigned"))
                .entrySet().stream()
                .map(entry -> {
                    Map<Boolean, BigDecimal> part = partitionBillableHours(entry.getValue());
                    BigDecimal b = part.getOrDefault(Boolean.TRUE, BigDecimal.ZERO);
                    BigDecimal nb = part.getOrDefault(Boolean.FALSE, BigDecimal.ZERO);
                    BigDecimal tot = b.add(nb);
                    return new DepartmentUtilization(entry.getKey(), b, nb, tot, computeRatio(b, tot));
                })
                .sorted(Comparator.comparing(DepartmentUtilization::departmentName))
                .toList();

        // Invoice financial totals & unpaid aging buckets
        List<Invoice> nonVoid = invoices.stream()
                .filter(i -> i.getStatus() != InvoiceStatus.VOID)
                .toList();

        BigDecimal totalInvoiced = nonVoid.stream()
                .map(Invoice::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalCollected = nonVoid.stream()
                .map(Invoice::getAmountPaid)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalOutstanding = nonVoid.stream()
                .map(Invoice::getBalanceDue)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        List<AgingBucket> aging = computeAgingBuckets(nonVoid, today);

        return new BillingAnalyticsOverview(
                from, to,
                totalInvoiced, totalCollected, totalOutstanding,
                orgBillable, orgNonBillable, orgUtil,
                empUtil, deptUtil, aging);
    }

    private Map<Boolean, BigDecimal> partitionBillableHours(List<TimesheetEntry> entries) {
        return entries.stream().collect(Collectors.partitioningBy(
                TimesheetEntry::isBillable,
                Collectors.reducing(BigDecimal.ZERO, TimesheetEntry::getHours, BigDecimal::add)));
    }

    private List<AgingBucket> computeAgingBuckets(List<Invoice> invoices, LocalDate today) {
        List<String> orderedBuckets = List.of("Current", "1-30 Days Overdue", "31-60 Days Overdue", "60+ Days Overdue");
        Map<String, List<Invoice>> grouped = invoices.stream()
                .filter(i -> i.getBalanceDue().compareTo(BigDecimal.ZERO) > 0)
                .collect(Collectors.groupingBy(inv -> classifyAgingBucket(inv.getDueDate(), today)));

        return orderedBuckets.stream()
                .map(name -> {
                    List<Invoice> bucketInvoices = grouped.getOrDefault(name, List.of());
                    BigDecimal sum = bucketInvoices.stream()
                            .map(Invoice::getBalanceDue)
                            .reduce(BigDecimal.ZERO, BigDecimal::add)
                            .setScale(2, RoundingMode.HALF_UP);
                    return new AgingBucket(name, bucketInvoices.size(), sum);
                })
                .toList();
    }

    private String classifyAgingBucket(LocalDate dueDate, LocalDate today) {
        long daysPastDue = ChronoUnit.DAYS.between(dueDate, today);
        if (daysPastDue <= 0) {
            return "Current";
        }
        if (daysPastDue <= 30) {
            return "1-30 Days Overdue";
        }
        if (daysPastDue <= 60) {
            return "31-60 Days Overdue";
        }
        return "60+ Days Overdue";
    }

    private BigDecimal computeRatio(BigDecimal numerator, BigDecimal denominator) {
        if (denominator.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        return numerator.multiply(new BigDecimal("100"))
                .divide(denominator, 1, RoundingMode.HALF_UP);
    }
}
