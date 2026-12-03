package com.openorg.hrms.employee.service;

import com.openorg.hrms.employee.dto.LeaveDtos.*;
import com.openorg.hrms.employee.model.*;
import com.openorg.hrms.employee.repository.*;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.security.UserPrincipal;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeaveService {

    private static final Set<LeaveStatus> ACTIVE_OVERLAP_STATUSES =
            Set.of(LeaveStatus.PENDING, LeaveStatus.APPROVED);

    private final LeaveTypeRepository leaveTypeRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final HolidayRepository holidayRepository;
    private final EmployeeRepository employeeRepository;

    public LeaveService(
            LeaveTypeRepository leaveTypeRepository,
            LeaveBalanceRepository leaveBalanceRepository,
            LeaveRequestRepository leaveRequestRepository,
            HolidayRepository holidayRepository,
            EmployeeRepository employeeRepository) {
        this.leaveTypeRepository = leaveTypeRepository;
        this.leaveBalanceRepository = leaveBalanceRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.holidayRepository = holidayRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<LeaveTypeResponse> listLeaveTypes() {
        return leaveTypeRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(LeaveTypeResponse::from)
                .toList();
    }

    @Transactional
    public List<LeaveBalanceResponse> getMyBalances(UserPrincipal principal, int year) {
        Employee emp = resolveEmployee(principal);
        ensureBalancesProvisioned(emp, year);
        return leaveBalanceRepository.findByEmployeeIdAndYearOrderByLeaveTypeNameAsc(emp.getId(), year).stream()
                .map(LeaveBalanceResponse::from)
                .toList();
    }

    @Transactional
    public void ensureBalancesProvisioned(Employee employee, int year) {
        List<LeaveType> activeTypes = leaveTypeRepository.findByActiveTrueOrderByNameAsc();
        for (LeaveType lt : activeTypes) {
            leaveBalanceRepository
                    .findByEmployeeIdAndLeaveTypeIdAndYear(employee.getId(), lt.getId(), year)
                    .orElseGet(() -> {
                        LeaveBalance balance = new LeaveBalance();
                        balance.setEmployee(employee);
                        balance.setLeaveType(lt);
                        balance.setYear(year);
                        balance.setAllocatedDays(lt.getDefaultAnnualAllocation());
                        balance.setUsedDays(BigDecimal.ZERO);
                        balance.setPendingDays(BigDecimal.ZERO);
                        return leaveBalanceRepository.save(balance);
                    });
        }
    }

    @Transactional(readOnly = true)
    public List<LeaveRequestResponse> getMyLeaveRequests(UserPrincipal principal) {
        Employee emp = resolveEmployee(principal);
        return leaveRequestRepository.findByEmployeeIdOrderByCreatedAtDesc(emp.getId()).stream()
                .map(LeaveRequestResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<LeaveRequestResponse> getTeamLeaveRequests(UserPrincipal principal) {
        boolean isOrgWide = principal.getRoleNames().contains("ADMIN")
                || principal.getRoleNames().contains("HR");
        if (isOrgWide) {
            return leaveRequestRepository.findAllByOrderByCreatedAtDesc().stream()
                    .map(LeaveRequestResponse::from)
                    .toList();
        }
        Employee manager = resolveEmployee(principal);
        List<UUID> reportIds = employeeRepository.findByReportingManagerId(manager.getId()).stream()
                .map(Employee::getId)
                .toList();
        if (reportIds.isEmpty()) {
            return List.of();
        }
        return leaveRequestRepository.findByEmployeeIdInOrderByCreatedAtDesc(reportIds).stream()
                .map(LeaveRequestResponse::from)
                .toList();
    }

    @Transactional
    public LeaveRequestResponse applyLeave(UserPrincipal principal, ApplyLeaveRequest request) {
        Employee emp = resolveEmployee(principal);
        return LeaveRequestResponse.from(applyLeaveForEmployee(emp, request));
    }

    @Transactional
    public LeaveRequest applyLeaveForEmployee(Employee emp, ApplyLeaveRequest request) {
        if (request.endDate().isBefore(request.startDate())) {
            throw new BusinessRuleException("End date cannot be before start date.");
        }
        if (request.startDate().getYear() != request.endDate().getYear()) {
            throw new BusinessRuleException("Leave requests cannot span across calendar years.");
        }

        LeaveType leaveType = leaveTypeRepository.findById(request.leaveTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("Leave type not found: " + request.leaveTypeId()));

        Set<LocalDate> nonOptionalHolidays = holidayRepository
                .findByHolidayDateBetweenOrderByHolidayDateAsc(request.startDate(), request.endDate())
                .stream()
                .filter(h -> !h.isOptionalHoliday())
                .map(Holiday::getHolidayDate)
                .collect(Collectors.toSet());

        BigDecimal totalDays = calculateWorkingDays(request.startDate(), request.endDate(), nonOptionalHolidays);
        if (totalDays.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessRuleException("Selected date range contains no working days (only weekends/holidays).");
        }

        if (leaveRequestRepository.existsOverlapping(
                emp.getId(), request.startDate(), request.endDate(), ACTIVE_OVERLAP_STATUSES)) {
            throw new ConflictException("You already have a pending or approved leave overlapping these dates.");
        }

        int year = request.startDate().getYear();
        ensureBalancesProvisioned(emp, year);
        LeaveBalance balance = leaveBalanceRepository
                .findByEmployeeIdAndLeaveTypeIdAndYear(emp.getId(), leaveType.getId(), year)
                .orElseThrow(() -> new ResourceNotFoundException("Leave balance record not found."));

        if (leaveType.isPaid() && balance.getAvailableDays().compareTo(totalDays) < 0) {
            throw new BusinessRuleException(
                    "Insufficient " + leaveType.getName() + " balance. Requested: " + totalDays
                            + ", Available: " + balance.getAvailableDays());
        }

        balance.setPendingDays(balance.getPendingDays().add(totalDays));
        leaveBalanceRepository.save(balance);

        LeaveRequest lr = new LeaveRequest();
        lr.setEmployee(emp);
        lr.setLeaveType(leaveType);
        lr.setStartDate(request.startDate());
        lr.setEndDate(request.endDate());
        lr.setTotalDays(totalDays);
        lr.setReason(request.reason() != null ? request.reason().trim() : null);
        lr.setStatus(LeaveStatus.PENDING);

        return leaveRequestRepository.save(lr);
    }

    @Transactional
    public LeaveRequestResponse cancelLeave(UserPrincipal principal, UUID leaveRequestId) {
        Employee emp = resolveEmployee(principal);
        LeaveRequest lr = findLeaveRequest(leaveRequestId);
        if (!lr.getEmployee().getId().equals(emp.getId())) {
            throw new AccessDeniedException("You can only cancel your own leave requests.");
        }
        if (lr.getStatus() != LeaveStatus.PENDING) {
            throw new BusinessRuleException("Only PENDING leave requests can be cancelled.");
        }

        LeaveBalance balance = findBalance(lr);
        balance.setPendingDays(balance.getPendingDays().subtract(lr.getTotalDays()).max(BigDecimal.ZERO));
        leaveBalanceRepository.save(balance);

        lr.setStatus(LeaveStatus.CANCELLED);
        return LeaveRequestResponse.from(leaveRequestRepository.save(lr));
    }

    @Transactional
    public LeaveRequestResponse approveLeave(UserPrincipal principal, UUID leaveRequestId, String comment) {
        Employee reviewer = resolveEmployee(principal);
        LeaveRequest lr = findLeaveRequest(leaveRequestId);
        verifyCanReview(principal, reviewer, lr);

        if (lr.getStatus() != LeaveStatus.PENDING) {
            throw new BusinessRuleException("Only PENDING leave requests can be approved.");
        }

        LeaveBalance balance = findBalance(lr);
        balance.setPendingDays(balance.getPendingDays().subtract(lr.getTotalDays()).max(BigDecimal.ZERO));
        balance.setUsedDays(balance.getUsedDays().add(lr.getTotalDays()));
        leaveBalanceRepository.save(balance);

        lr.setStatus(LeaveStatus.APPROVED);
        lr.setReviewer(reviewer);
        lr.setReviewComment(comment != null ? comment.trim() : null);
        lr.setReviewedAt(Instant.now());
        return LeaveRequestResponse.from(leaveRequestRepository.save(lr));
    }

    @Transactional
    public LeaveRequestResponse rejectLeave(UserPrincipal principal, UUID leaveRequestId, String comment) {
        Employee reviewer = resolveEmployee(principal);
        LeaveRequest lr = findLeaveRequest(leaveRequestId);
        verifyCanReview(principal, reviewer, lr);

        if (lr.getStatus() != LeaveStatus.PENDING) {
            throw new BusinessRuleException("Only PENDING leave requests can be rejected.");
        }

        LeaveBalance balance = findBalance(lr);
        balance.setPendingDays(balance.getPendingDays().subtract(lr.getTotalDays()).max(BigDecimal.ZERO));
        leaveBalanceRepository.save(balance);

        lr.setStatus(LeaveStatus.REJECTED);
        lr.setReviewer(reviewer);
        lr.setReviewComment(comment != null ? comment.trim() : null);
        lr.setReviewedAt(Instant.now());
        return LeaveRequestResponse.from(leaveRequestRepository.save(lr));
    }

    public BigDecimal calculateWorkingDays(LocalDate start, LocalDate end, Set<LocalDate> holidays) {
        long count = start.datesUntil(end.plusDays(1))
                .filter(d -> d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY)
                .filter(d -> !holidays.contains(d))
                .count();
        return BigDecimal.valueOf(count);
    }

    private void verifyCanReview(UserPrincipal principal, Employee reviewer, LeaveRequest lr) {
        boolean isAdmin = principal.getRoleNames().contains("ADMIN");
        boolean isHr = principal.getRoleNames().contains("HR");
        boolean isDirectManager = lr.getEmployee().getReportingManager() != null
                && lr.getEmployee().getReportingManager().getId().equals(reviewer.getId());

        if (!isAdmin && lr.getEmployee().getId().equals(reviewer.getId())) {
            throw new BusinessRuleException("You cannot approve or reject your own leave request.");
        }
        if (!isAdmin && !isHr && !isDirectManager) {
            throw new AccessDeniedException("Only the reporting manager, HR, or Admin can review this leave request.");
        }
    }

    private Employee resolveEmployee(UserPrincipal principal) {
        return employeeRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new BusinessRuleException(
                        "No employee profile is linked to user account: " + principal.getEmail()));
    }

    private LeaveRequest findLeaveRequest(UUID id) {
        return leaveRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found: " + id));
    }

    private LeaveBalance findBalance(LeaveRequest lr) {
        return leaveBalanceRepository
                .findByEmployeeIdAndLeaveTypeIdAndYear(
                        lr.getEmployee().getId(),
                        lr.getLeaveType().getId(),
                        lr.getStartDate().getYear())
                .orElseThrow(() -> new ResourceNotFoundException("Leave balance not found for request."));
    }
}
