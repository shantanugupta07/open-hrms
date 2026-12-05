package com.openorg.hrms.billing.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.openorg.hrms.billing.dto.AnalyticsDtos.ProfitabilityOverview;
import com.openorg.hrms.billing.dto.AnalyticsDtos.ProjectProfitability;
import com.openorg.hrms.billing.model.Invoice;
import com.openorg.hrms.billing.model.InvoiceLineItem;
import com.openorg.hrms.billing.model.InvoiceStatus;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.project.model.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ProfitabilityAnalyticsServiceTest {

    private final ProfitabilityAnalyticsService service =
            new ProfitabilityAnalyticsService(null, null, null, null, new BigDecimal("160"));

    @Test
    void computesProjectAndClientGrossMarginsAndHealthStatuses() {
        Client acme = new Client();
        acme.setId(UUID.randomUUID());
        acme.setCode("ACME");
        acme.setName("Acme Corp");
        acme.setBillingCurrency("USD");

        Project billableProj = new Project();
        billableProj.setId(UUID.randomUUID());
        billableProj.setClient(acme);
        billableProj.setCode("ACME-CLOUD");
        billableProj.setName("Acme Cloud");
        billableProj.setProjectType(ProjectType.TIME_AND_MATERIALS);
        billableProj.setDefaultHourlyRate(new BigDecimal("120.00"));

        Project internalProj = new Project();
        internalProj.setId(UUID.randomUUID());
        internalProj.setClient(acme);
        internalProj.setCode("INT-RD");
        internalProj.setName("Internal R&D");
        internalProj.setProjectType(ProjectType.NON_BILLABLE);
        internalProj.setDefaultHourlyRate(BigDecimal.ZERO);

        Employee alice = new Employee();
        alice.setId(UUID.randomUUID());
        alice.setFirstName("Alice");
        alice.setLastName("Chen");

        // Alice monthly gross = $8,000 -> $50.00/hr at 160h/month
        Map<UUID, BigDecimal> salaries = Map.of(alice.getId(), new BigDecimal("8000.00"));

        TimesheetEntry billableEntry = entry(alice, billableProj, "10.00", true, TimesheetStatus.APPROVED);
        TimesheetEntry rejectedEntry = entry(alice, billableProj, "5.00", true, TimesheetStatus.REJECTED);
        TimesheetEntry internalEntry = entry(alice, internalProj, "4.00", false, TimesheetStatus.APPROVED);

        LocalDate from = LocalDate.of(2026, 12, 1);
        LocalDate to = LocalDate.of(2026, 12, 31);

        Invoice inv = new Invoice();
        inv.setStatus(InvoiceStatus.SENT);
        inv.setPeriodStart(from);
        inv.setPeriodEnd(to);
        InvoiceLineItem line = new InvoiceLineItem();
        line.setProject(billableProj);
        line.setLineTotal(new BigDecimal("1400.00"));
        inv.addLineItem(line);

        // Override rate of $140/hr for Alice on ACME-CLOUD
        ProfitabilityOverview result = service.computeProfitability(
                from,
                to,
                List.of(billableEntry, rejectedEntry, internalEntry),
                salaries,
                List.of(inv),
                (proj, empId) -> proj.getId().equals(billableProj.getId())
                        ? new BigDecimal("140.00")
                        : BigDecimal.ZERO,
                new BigDecimal("160"));

        assertThat(result.missingSalaryStructureCount()).isEqualTo(0);
        // Revenue: 10h * $140 = $1,400.00 (rejected 5h excluded)
        assertThat(result.totalAccruedRevenue()).isEqualByComparingTo("1400.00");
        // Cost: (10h + 4h) * $50 = $700.00
        assertThat(result.totalDeliveryCost()).isEqualByComparingTo("700.00");
        assertThat(result.totalGrossProfit()).isEqualByComparingTo("700.00");
        assertThat(result.blendedMarginPercent()).isEqualByComparingTo("50.0");

        ProjectProfitability cloud = result.projects().stream()
                .filter(p -> p.projectCode().equals("ACME-CLOUD"))
                .findFirst()
                .orElseThrow();
        assertThat(cloud.accruedRevenue()).isEqualByComparingTo("1400.00");
        assertThat(cloud.invoicedAmount()).isEqualByComparingTo("1400.00");
        assertThat(cloud.deliveryCost()).isEqualByComparingTo("500.00");
        assertThat(cloud.grossProfit()).isEqualByComparingTo("900.00");
        assertThat(cloud.grossMarginPercent()).isEqualByComparingTo("64.3");
        assertThat(cloud.healthStatus()).isEqualTo("HEALTHY");

        ProjectProfitability rd = result.projects().stream()
                .filter(p -> p.projectCode().equals("INT-RD"))
                .findFirst()
                .orElseThrow();
        assertThat(rd.accruedRevenue()).isEqualByComparingTo("0.00");
        assertThat(rd.deliveryCost()).isEqualByComparingTo("200.00");
        assertThat(rd.grossProfit()).isEqualByComparingTo("-200.00");
        assertThat(rd.healthStatus()).isEqualTo("INTERNAL");
    }

    @Test
    void flagsMissingSalaryStructuresAndAtRiskLowMarginProjects() {
        Client globex = new Client();
        globex.setId(UUID.randomUUID());
        globex.setCode("GLOBEX");
        globex.setName("Globex");
        globex.setBillingCurrency("EUR");

        Project lowMarginProj = new Project();
        lowMarginProj.setId(UUID.randomUUID());
        lowMarginProj.setClient(globex);
        lowMarginProj.setCode("GLX-LOW");
        lowMarginProj.setName("Low Margin Retainer");
        lowMarginProj.setProjectType(ProjectType.RETAINER);
        lowMarginProj.setDefaultHourlyRate(new BigDecimal("60.00"));

        Employee senior = new Employee();
        senior.setId(UUID.randomUUID());
        Employee unconfigured = new Employee();
        unconfigured.setId(UUID.randomUUID());

        // Senior costs $16,000/160 = $100/hr while billed at $60/hr -> negative margin -> AT_RISK
        Map<UUID, BigDecimal> salaries = Map.of(senior.getId(), new BigDecimal("16000.00"));

        ProfitabilityOverview result = service.computeProfitability(
                LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 31),
                List.of(
                        entry(senior, lowMarginProj, "10.00", true, TimesheetStatus.APPROVED),
                        entry(unconfigured, lowMarginProj, "2.00", true, TimesheetStatus.SUBMITTED)),
                salaries,
                List.of(),
                (proj, empId) -> proj.getDefaultHourlyRate(),
                new BigDecimal("160"));

        assertThat(result.missingSalaryStructureCount()).isEqualTo(1);
        assertThat(result.projects()).hasSize(1);
        assertThat(result.projects().getFirst().healthStatus()).isEqualTo("AT_RISK");
        assertThat(result.projects().getFirst().grossProfit()).isNegative();
    }

    private TimesheetEntry entry(
            Employee emp, Project proj, String hours, boolean billable, TimesheetStatus status) {
        TimesheetEntry e = new TimesheetEntry();
        e.setEmployee(emp);
        e.setProject(proj);
        e.setHours(new BigDecimal(hours));
        e.setBillable(billable);
        e.setStatus(status);
        return e;
    }
}
