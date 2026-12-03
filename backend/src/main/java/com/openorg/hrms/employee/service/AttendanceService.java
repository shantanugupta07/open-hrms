package com.openorg.hrms.employee.service;

import com.openorg.hrms.employee.dto.AttendanceDtos.*;
import com.openorg.hrms.employee.model.AttendanceLog;
import com.openorg.hrms.employee.model.AttendanceStatus;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.repository.AttendanceLogRepository;
import com.openorg.hrms.employee.repository.EmployeeRepository;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.security.UserPrincipal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AttendanceService {

    static final int FULL_DAY_MIN_MINUTES = 240;

    private final AttendanceLogRepository attendanceLogRepository;
    private final EmployeeRepository employeeRepository;

    public AttendanceService(
            AttendanceLogRepository attendanceLogRepository,
            EmployeeRepository employeeRepository) {
        this.attendanceLogRepository = attendanceLogRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional
    public AttendanceResponse checkIn(UserPrincipal principal, String notes) {
        Employee emp = resolveEmployee(principal);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        if (attendanceLogRepository.findByEmployeeIdAndWorkDate(emp.getId(), today).isPresent()) {
            throw new ConflictException("You have already checked in for " + today + ".");
        }

        AttendanceLog log = new AttendanceLog();
        log.setEmployee(emp);
        log.setWorkDate(today);
        log.setCheckInAt(Instant.now());
        log.setStatus(AttendanceStatus.PRESENT);
        log.setNotes(notes != null ? notes.trim() : null);

        return AttendanceResponse.from(attendanceLogRepository.save(log));
    }

    @Transactional
    public AttendanceResponse checkOut(UserPrincipal principal, String notes) {
        Employee emp = resolveEmployee(principal);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        AttendanceLog log = attendanceLogRepository.findByEmployeeIdAndWorkDate(emp.getId(), today)
                .orElseThrow(() -> new BusinessRuleException("No check-in record found for today (" + today + ")."));

        if (log.getCheckOutAt() != null) {
            throw new ConflictException("You have already checked out for " + today + ".");
        }

        Instant now = Instant.now();
        int minutes = computeWorkMinutes(log.getCheckInAt(), now);
        log.setCheckOutAt(now);
        log.setWorkMinutes(minutes);
        log.setStatus(classifyStatus(minutes));
        if (notes != null && !notes.isBlank()) {
            log.setNotes(notes.trim());
        }

        return AttendanceResponse.from(attendanceLogRepository.save(log));
    }

    @Transactional(readOnly = true)
    public List<AttendanceResponse> getMyAttendance(UserPrincipal principal, LocalDate from, LocalDate to) {
        Employee emp = resolveEmployee(principal);
        LocalDate end = (to != null) ? to : LocalDate.now(ZoneOffset.UTC);
        LocalDate start = (from != null) ? from : end.withDayOfMonth(1);
        return attendanceLogRepository
                .findByEmployeeIdAndWorkDateBetweenOrderByWorkDateDesc(emp.getId(), start, end)
                .stream()
                .map(AttendanceResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AttendanceResponse> getTeamAttendance(UserPrincipal principal, LocalDate from, LocalDate to) {
        LocalDate end = (to != null) ? to : LocalDate.now(ZoneOffset.UTC);
        LocalDate start = (from != null) ? from : end.minusDays(14);

        boolean isOrgWide = principal.getRoleNames().contains("ADMIN")
                || principal.getRoleNames().contains("HR");
        if (isOrgWide) {
            return attendanceLogRepository.findByWorkDateBetweenOrderByWorkDateDesc(start, end).stream()
                    .map(AttendanceResponse::from)
                    .toList();
        }

        Employee manager = resolveEmployee(principal);
        List<UUID> reportIds = employeeRepository.findByReportingManagerId(manager.getId()).stream()
                .map(Employee::getId)
                .toList();
        if (reportIds.isEmpty()) {
            return List.of();
        }
        return attendanceLogRepository
                .findByEmployeeIdInAndWorkDateBetweenOrderByWorkDateDesc(reportIds, start, end)
                .stream()
                .map(AttendanceResponse::from)
                .toList();
    }

    @Transactional
    public AttendanceResponse regularize(UserPrincipal principal, RegularizeAttendanceRequest request) {
        if (request.checkOutAt().isBefore(request.checkInAt())) {
            throw new BusinessRuleException("Check-out time cannot be before check-in time.");
        }

        Employee actor = resolveEmployee(principal);
        Employee target = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + request.employeeId()));

        boolean isAdminOrHr = principal.getRoleNames().contains("ADMIN")
                || principal.getRoleNames().contains("HR");
        boolean isDirectManager = target.getReportingManager() != null
                && target.getReportingManager().getId().equals(actor.getId());
        if (!isAdminOrHr && !isDirectManager) {
            throw new AccessDeniedException("Only the reporting manager, HR, or Admin can regularize attendance.");
        }

        AttendanceLog log = attendanceLogRepository
                .findByEmployeeIdAndWorkDate(target.getId(), request.workDate())
                .orElseGet(() -> {
                    AttendanceLog created = new AttendanceLog();
                    created.setEmployee(target);
                    created.setWorkDate(request.workDate());
                    return created;
                });

        int minutes = computeWorkMinutes(request.checkInAt(), request.checkOutAt());
        log.setCheckInAt(request.checkInAt());
        log.setCheckOutAt(request.checkOutAt());
        log.setWorkMinutes(minutes);
        log.setStatus(AttendanceStatus.REGULARIZED);
        log.setRegularizedBy(actor);
        log.setNotes(request.notes() != null ? request.notes().trim() : "Regularized by " + actor.getFullName());

        return AttendanceResponse.from(attendanceLogRepository.save(log));
    }

    @Transactional
    public void seedAttendanceIfAbsent(Employee emp, LocalDate date, Instant checkIn, Instant checkOut) {
        if (attendanceLogRepository.findByEmployeeIdAndWorkDate(emp.getId(), date).isEmpty()) {
            AttendanceLog log = new AttendanceLog();
            log.setEmployee(emp);
            log.setWorkDate(date);
            log.setCheckInAt(checkIn);
            log.setCheckOutAt(checkOut);
            int mins = computeWorkMinutes(checkIn, checkOut);
            log.setWorkMinutes(mins);
            log.setStatus(classifyStatus(mins));
            attendanceLogRepository.save(log);
        }
    }

    public int computeWorkMinutes(Instant checkIn, Instant checkOut) {
        if (checkIn == null || checkOut == null || checkOut.isBefore(checkIn)) {
            return 0;
        }
        return (int) Duration.between(checkIn, checkOut).toMinutes();
    }

    public AttendanceStatus classifyStatus(int workMinutes) {
        return workMinutes >= FULL_DAY_MIN_MINUTES ? AttendanceStatus.PRESENT : AttendanceStatus.HALF_DAY;
    }

    private Employee resolveEmployee(UserPrincipal principal) {
        return employeeRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new BusinessRuleException(
                        "No employee profile is linked to user account: " + principal.getEmail()));
    }
}
