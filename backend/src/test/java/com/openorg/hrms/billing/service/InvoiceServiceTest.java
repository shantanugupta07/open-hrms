package com.openorg.hrms.billing.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.openorg.hrms.billing.model.InvoiceLineItem;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.project.model.*;
import com.openorg.hrms.project.service.ProjectService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class InvoiceServiceTest {

    @Mock private ProjectService projectService;

    @Test
    void aggregateLineItemsGroupsByProjectAndEmployeeWithRatePrecedence() {
        InvoiceService service = new InvoiceService(null, null, null, null, projectService, null);

        Project proj = new Project();
        proj.setId(UUID.randomUUID());
        proj.setCode("ACME-CLOUD");
        proj.setName("Acme Cloud Migration");
        proj.setProjectType(ProjectType.TIME_AND_MATERIALS);
        proj.setDefaultHourlyRate(new BigDecimal("120.00"));

        Employee alice = emp("Alice", "Chen");
        Employee bob = emp("Bob", "Martinez");

        ProjectAllocation aliceAlloc = new ProjectAllocation();
        aliceAlloc.setProject(proj);
        aliceAlloc.setEmployee(alice);
        aliceAlloc.setOverrideHourlyRate(new BigDecimal("140.00"));

        when(projectService.findAllocationOrNull(proj.getId(), alice.getId())).thenReturn(aliceAlloc);
        when(projectService.findAllocationOrNull(proj.getId(), bob.getId())).thenReturn(null);
        when(projectService.resolveEffectiveHourlyRate(proj, aliceAlloc)).thenReturn(new BigDecimal("140.00"));
        when(projectService.resolveEffectiveHourlyRate(proj, null)).thenReturn(new BigDecimal("120.00"));

        List<TimesheetEntry> entries = List.of(
                ts(alice, proj, "6.50"),
                ts(alice, proj, "3.50"),
                ts(bob, proj, "4.00"));

        List<InvoiceLineItem> lines = service.aggregateLineItems(entries);

        assertThat(lines).hasSize(2);
        InvoiceLineItem aliceLine = lines.get(0);
        assertThat(aliceLine.getHours()).isEqualByComparingTo("10.00");
        assertThat(aliceLine.getHourlyRate()).isEqualByComparingTo("140.00");
        assertThat(aliceLine.getLineTotal()).isEqualByComparingTo("1400.00");

        InvoiceLineItem bobLine = lines.get(1);
        assertThat(bobLine.getHours()).isEqualByComparingTo("4.00");
        assertThat(bobLine.getHourlyRate()).isEqualByComparingTo("120.00");
        assertThat(bobLine.getLineTotal()).isEqualByComparingTo("480.00");
    }

    private Employee emp(String first, String last) {
        Employee e = new Employee();
        e.setId(UUID.randomUUID());
        e.setFirstName(first);
        e.setLastName(last);
        return e;
    }

    private TimesheetEntry ts(Employee e, Project p, String hours) {
        TimesheetEntry t = new TimesheetEntry();
        t.setId(UUID.randomUUID());
        t.setEmployee(e);
        t.setProject(p);
        t.setWorkDate(LocalDate.of(2026, 12, 1));
        t.setHours(new BigDecimal(hours));
        t.setBillable(true);
        t.setStatus(TimesheetStatus.APPROVED);
        return t;
    }
}
