package com.openorg.hrms.employee.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.openorg.hrms.employee.dto.LeaveDtos.ApplyLeaveRequest;
import com.openorg.hrms.employee.model.*;
import com.openorg.hrms.employee.repository.*;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class LeaveServiceTest {

    @Mock private LeaveTypeRepository leaveTypeRepository;
    @Mock private LeaveBalanceRepository leaveBalanceRepository;
    @Mock private LeaveRequestRepository leaveRequestRepository;
    @Mock private HolidayRepository holidayRepository;
    @Mock private EmployeeRepository employeeRepository;

    @InjectMocks private LeaveService leaveService;

    @Test
    void calculateWorkingDaysExcludesWeekendsAndHolidays() {
        // Mon 2026-12-07 through Sun 2026-12-13 (5 weekdays), with Wed 2026-12-09 as a holiday -> 4 working days
        LocalDate start = LocalDate.of(2026, 12, 7);
        LocalDate end = LocalDate.of(2026, 12, 13);
        Set<LocalDate> holidays = Set.of(LocalDate.of(2026, 12, 9));

        BigDecimal days = leaveService.calculateWorkingDays(start, end, holidays);

        assertThat(days).isEqualByComparingTo("4");
    }

    @Test
    void applyLeaveRejectsOverlappingLeaveRange() {
        Employee emp = employee();
        LeaveType annual = annualType();

        when(leaveTypeRepository.findById(annual.getId())).thenReturn(Optional.of(annual));
        when(holidayRepository.findByHolidayDateBetweenOrderByHolidayDateAsc(any(), any())).thenReturn(List.of());
        when(leaveRequestRepository.existsOverlapping(eq(emp.getId()), any(), any(), any())).thenReturn(true);

        ApplyLeaveRequest req = new ApplyLeaveRequest(
                annual.getId(), LocalDate.of(2026, 12, 7), LocalDate.of(2026, 12, 8), "Trip");

        assertThatThrownBy(() -> leaveService.applyLeaveForEmployee(emp, req))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("overlapping");
    }

    @Test
    void applyLeaveRejectsInsufficientBalanceAndDeductsPendingWhenValid() {
        Employee emp = employee();
        LeaveType annual = annualType();

        LeaveBalance balance = new LeaveBalance();
        balance.setEmployee(emp);
        balance.setLeaveType(annual);
        balance.setYear(2026);
        balance.setAllocatedDays(new BigDecimal("2.00"));
        balance.setUsedDays(new BigDecimal("1.00"));
        balance.setPendingDays(BigDecimal.ZERO);

        when(leaveTypeRepository.findById(annual.getId())).thenReturn(Optional.of(annual));
        when(leaveTypeRepository.findByActiveTrueOrderByNameAsc()).thenReturn(List.of(annual));
        when(holidayRepository.findByHolidayDateBetweenOrderByHolidayDateAsc(any(), any())).thenReturn(List.of());
        when(leaveRequestRepository.existsOverlapping(any(), any(), any(), any())).thenReturn(false);
        when(leaveBalanceRepository.findByEmployeeIdAndLeaveTypeIdAndYear(emp.getId(), annual.getId(), 2026))
                .thenReturn(Optional.of(balance));

        // Request 2 days when only 1 available -> BusinessRuleException
        ApplyLeaveRequest tooMany = new ApplyLeaveRequest(
                annual.getId(), LocalDate.of(2026, 12, 7), LocalDate.of(2026, 12, 8), "Vacation");
        assertThatThrownBy(() -> leaveService.applyLeaveForEmployee(emp, tooMany))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("Insufficient");

        // Request 1 day -> succeeds and increments pendingDays from 0 -> 1
        when(leaveRequestRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        ApplyLeaveRequest validReq = new ApplyLeaveRequest(
                annual.getId(), LocalDate.of(2026, 12, 7), LocalDate.of(2026, 12, 7), "Personal");
        LeaveRequest created = leaveService.applyLeaveForEmployee(emp, validReq);

        assertThat(created.getTotalDays()).isEqualByComparingTo("1");
        assertThat(created.getStatus()).isEqualTo(LeaveStatus.PENDING);
        assertThat(balance.getPendingDays()).isEqualByComparingTo("1");
        assertThat(balance.getAvailableDays()).isEqualByComparingTo("0");
    }

    private Employee employee() {
        Employee e = new Employee();
        e.setId(UUID.randomUUID());
        e.setEmployeeCode("EMP-10");
        e.setFirstName("Alice");
        e.setLastName("Chen");
        return e;
    }

    private LeaveType annualType() {
        LeaveType lt = new LeaveType();
        lt.setId(UUID.randomUUID());
        lt.setCode("ANNUAL");
        lt.setName("Annual Leave");
        lt.setDefaultAnnualAllocation(new BigDecimal("18.00"));
        lt.setPaid(true);
        return lt;
    }
}
