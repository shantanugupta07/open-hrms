package com.openorg.hrms.project.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.service.EmployeeService;
import com.openorg.hrms.project.dto.TimesheetDtos.TimesheetEntryRequest;
import com.openorg.hrms.project.dto.TimesheetDtos.WeeklySummary;
import com.openorg.hrms.project.model.*;
import com.openorg.hrms.project.repository.TimesheetEntryRepository;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TimesheetServiceTest {

    @Mock private TimesheetEntryRepository timesheetRepository;
    @Mock private ProjectService projectService;
    @Mock private EmployeeService employeeService;

    @InjectMocks private TimesheetService timesheetService;

    @Test
    void buildWeeklySummaryPartitionsBillableAndNonBillableHours() {
        Employee emp = sampleEmployee();
        Project proj = sampleProject(ProjectType.TIME_AND_MATERIALS);

        TimesheetEntry e1 = entry(emp, proj, new BigDecimal("6.00"), true);
        TimesheetEntry e2 = entry(emp, proj, new BigDecimal("2.00"), false);
        TimesheetEntry e3 = entry(emp, proj, new BigDecimal("2.00"), true);

        WeeklySummary summary = timesheetService.buildWeeklySummary(
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 7), List.of(e1, e2, e3));

        assertThat(summary.totalHours()).isEqualByComparingTo("10.00");
        assertThat(summary.billableHours()).isEqualByComparingTo("8.00");
        assertThat(summary.nonBillableHours()).isEqualByComparingTo("2.00");
        assertThat(summary.billableRatioPercent()).isEqualByComparingTo("80.0");
    }

    @Test
    void createEntryRejectsExceedingDaily24HourCap() {
        Employee emp = sampleEmployee();
        Project proj = sampleProject(ProjectType.TIME_AND_MATERIALS);
        LocalDate date = LocalDate.of(2026, 12, 3);

        TimesheetEntry existing = entry(emp, proj, new BigDecimal("20.00"), true);
        when(projectService.findEntityById(proj.getId())).thenReturn(proj);
        when(projectService.isEmployeeAllocated(proj.getId(), emp.getId())).thenReturn(true);
        when(timesheetRepository.findByEmployeeIdAndWorkDate(emp.getId(), date)).thenReturn(List.of(existing));

        TimesheetEntryRequest req = new TimesheetEntryRequest(
                proj.getId(), date, "Late night work", new BigDecimal("5.00"), true);

        assertThatThrownBy(() -> timesheetService.createEntryForEmployee(emp, req, false, TimesheetStatus.DRAFT))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("24.00");
    }

    @Test
    void nonBillableProjectForcesBillableFalse() {
        Employee emp = sampleEmployee();
        Project internal = sampleProject(ProjectType.NON_BILLABLE);
        LocalDate date = LocalDate.of(2026, 12, 3);

        when(projectService.findEntityById(internal.getId())).thenReturn(internal);
        when(projectService.isEmployeeAllocated(internal.getId(), emp.getId())).thenReturn(true);
        when(timesheetRepository.findByEmployeeIdAndWorkDate(emp.getId(), date)).thenReturn(List.of());
        when(timesheetRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TimesheetEntry saved = timesheetService.createEntryForEmployee(
                emp,
                new TimesheetEntryRequest(internal.getId(), date, "Internal tooling", new BigDecimal("3.00"), true),
                false,
                TimesheetStatus.DRAFT);

        assertThat(saved.isBillable()).isFalse();
    }

    private Employee sampleEmployee() {
        Employee e = new Employee();
        e.setId(UUID.randomUUID());
        e.setEmployeeCode("EMP-5");
        e.setFirstName("Alice");
        e.setLastName("Chen");
        return e;
    }

    private Project sampleProject(ProjectType type) {
        Client c = new Client();
        c.setId(UUID.randomUUID());
        c.setName("Acme Corp");
        Project p = new Project();
        p.setId(UUID.randomUUID());
        p.setClient(c);
        p.setCode("ACME-1");
        p.setName("Acme Migration");
        p.setProjectType(type);
        return p;
    }

    private TimesheetEntry entry(Employee emp, Project proj, BigDecimal hours, boolean billable) {
        TimesheetEntry e = new TimesheetEntry();
        e.setId(UUID.randomUUID());
        e.setEmployee(emp);
        e.setProject(proj);
        e.setWorkDate(LocalDate.of(2026, 12, 2));
        e.setTaskSummary("Task");
        e.setHours(hours);
        e.setBillable(billable);
        e.setStatus(TimesheetStatus.DRAFT);
        return e;
    }
}
