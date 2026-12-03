package com.openorg.hrms.billing.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.openorg.hrms.billing.dto.AnalyticsDtos.BillingAnalyticsOverview;
import com.openorg.hrms.billing.model.Invoice;
import com.openorg.hrms.billing.model.InvoiceStatus;
import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.project.model.TimesheetEntry;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class BillingAnalyticsServiceTest {

    private final BillingAnalyticsService service = new BillingAnalyticsService(null, null);

    @Test
    void computesUtilizationAndInvoiceAgingBuckets() {
        Department eng = new Department();
        eng.setName("Engineering");

        Employee alice = new Employee();
        alice.setId(UUID.randomUUID());
        alice.setEmployeeCode("EMP-5");
        alice.setFirstName("Alice");
        alice.setLastName("Chen");
        alice.setDepartment(eng);

        TimesheetEntry t1 = new TimesheetEntry();
        t1.setEmployee(alice);
        t1.setHours(new BigDecimal("8.00"));
        t1.setBillable(true);

        TimesheetEntry t2 = new TimesheetEntry();
        t2.setEmployee(alice);
        t2.setHours(new BigDecimal("2.00"));
        t2.setBillable(false);

        LocalDate today = LocalDate.of(2026, 12, 3);
        Invoice currentInv = inv(new BigDecimal("1000.00"), BigDecimal.ZERO, today.plusDays(15), InvoiceStatus.SENT);
        Invoice overdueInv = inv(new BigDecimal("500.00"), new BigDecimal("200.00"), today.minusDays(10), InvoiceStatus.OVERDUE);

        BillingAnalyticsOverview overview = service.computeOverview(
                today.minusDays(7), today, List.of(t1, t2), List.of(currentInv, overdueInv), today);

        assertThat(overview.orgUtilizationPercent()).isEqualByComparingTo("80.0");
        assertThat(overview.totalInvoiced()).isEqualByComparingTo("1500.00");
        assertThat(overview.totalCollected()).isEqualByComparingTo("200.00");
        assertThat(overview.totalOutstanding()).isEqualByComparingTo("1300.00");
        assertThat(overview.invoiceAging().get(0).outstandingAmount()).isEqualByComparingTo("1000.00");
        assertThat(overview.invoiceAging().get(1).outstandingAmount()).isEqualByComparingTo("300.00");
    }

    private Invoice inv(BigDecimal total, BigDecimal paid, LocalDate dueDate, InvoiceStatus status) {
        Invoice i = new Invoice();
        i.setTotalAmount(total);
        i.setAmountPaid(paid);
        i.setDueDate(dueDate);
        i.setStatus(status);
        return i;
    }
}
