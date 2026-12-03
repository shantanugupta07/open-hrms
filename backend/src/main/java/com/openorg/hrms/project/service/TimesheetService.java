package com.openorg.hrms.project.service;

import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.service.EmployeeService;
import com.openorg.hrms.project.dto.TimesheetDtos.*;
import com.openorg.hrms.project.model.*;
import com.openorg.hrms.project.repository.TimesheetEntryRepository;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.security.UserPrincipal;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TimesheetService {

    private static final BigDecimal MAX_DAILY_HOURS = new BigDecimal("24.00");

    private final TimesheetEntryRepository timesheetRepository;
    private final ProjectService projectService;
    private final EmployeeService employeeService;

    public TimesheetService(
            TimesheetEntryRepository timesheetRepository,
            ProjectService projectService,
            EmployeeService employeeService) {
        this.timesheetRepository = timesheetRepository;
        this.projectService = projectService;
        this.employeeService = employeeService;
    }

    @Transactional(readOnly = true)
    public WeeklySummary getMyWeeklyTimesheet(UserPrincipal principal, LocalDate weekStart) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        LocalDate start = normalizeWeekStart(weekStart);
        LocalDate end = start.plusDays(6);
        List<TimesheetEntry> entries = timesheetRepository
                .findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAscCreatedAtAsc(emp.getId(), start, end);
        return buildWeeklySummary(start, end, entries);
    }

    /**
     * Uses Java Streams Collectors.partitioningBy(TimesheetEntry::isBillable)
     * to compute billable vs non-billable hours and billable ratio in a single pass.
     */
    public WeeklySummary buildWeeklySummary(LocalDate start, LocalDate end, List<TimesheetEntry> entries) {
        Map<Boolean, BigDecimal> partitioned = entries.stream()
                .collect(Collectors.partitioningBy(
                        TimesheetEntry::isBillable,
                        Collectors.reducing(BigDecimal.ZERO, TimesheetEntry::getHours, BigDecimal::add)));

        BigDecimal billableHours = partitioned.getOrDefault(Boolean.TRUE, BigDecimal.ZERO);
        BigDecimal nonBillableHours = partitioned.getOrDefault(Boolean.FALSE, BigDecimal.ZERO);
        BigDecimal totalHours = billableHours.add(nonBillableHours);
        BigDecimal ratio = totalHours.compareTo(BigDecimal.ZERO) > 0
                ? billableHours.multiply(new BigDecimal("100"))
                        .divide(totalHours, 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        return new WeeklySummary(
                start,
                end,
                totalHours,
                billableHours,
                nonBillableHours,
                ratio,
                entries.stream().map(TimesheetEntryResponse::from).toList());
    }

    @Transactional
    public TimesheetEntryResponse createEntry(UserPrincipal principal, TimesheetEntryRequest req) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        boolean isAdmin = principal.getRoleNames().contains("ADMIN");
        return TimesheetEntryResponse.from(createEntryForEmployee(emp, req, isAdmin, TimesheetStatus.DRAFT));
    }

    @Transactional
    public TimesheetEntry createEntryForEmployee(
            Employee emp,
            TimesheetEntryRequest req,
            boolean bypassAllocationCheck,
            TimesheetStatus initialStatus) {
        Project project = projectService.findEntityById(req.projectId());
        if (!bypassAllocationCheck && !projectService.isEmployeeAllocated(project.getId(), emp.getId())) {
            throw new BusinessRuleException("You are not actively allocated to project '" + project.getName() + "'.");
        }

        validateDailyHoursCap(emp.getId(), req.workDate(), req.hours(), null);

        boolean billable = project.getProjectType() != ProjectType.NON_BILLABLE
                && (req.billable() == null || req.billable());

        TimesheetEntry entry = new TimesheetEntry();
        entry.setEmployee(emp);
        entry.setProject(project);
        entry.setWorkDate(req.workDate());
        entry.setTaskSummary(req.taskSummary().trim());
        entry.setHours(req.hours());
        entry.setBillable(billable);
        entry.setStatus(initialStatus);

        return timesheetRepository.save(entry);
    }

    @Transactional
    public TimesheetEntryResponse updateEntry(UserPrincipal principal, UUID entryId, TimesheetEntryRequest req) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        TimesheetEntry entry = findEntity(entryId);
        ensureOwnerAndEditable(emp, entry);

        Project project = projectService.findEntityById(req.projectId());
        boolean isAdmin = principal.getRoleNames().contains("ADMIN");
        if (!isAdmin && !projectService.isEmployeeAllocated(project.getId(), emp.getId())) {
            throw new BusinessRuleException("You are not actively allocated to project '" + project.getName() + "'.");
        }

        validateDailyHoursCap(emp.getId(), req.workDate(), req.hours(), entry.getId());

        boolean billable = project.getProjectType() != ProjectType.NON_BILLABLE
                && (req.billable() == null || req.billable());

        entry.setProject(project);
        entry.setWorkDate(req.workDate());
        entry.setTaskSummary(req.taskSummary().trim());
        entry.setHours(req.hours());
        entry.setBillable(billable);
        if (entry.getStatus() == TimesheetStatus.REJECTED) {
            entry.setStatus(TimesheetStatus.DRAFT);
        }

        return TimesheetEntryResponse.from(timesheetRepository.save(entry));
    }

    @Transactional
    public void deleteEntry(UserPrincipal principal, UUID entryId) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        TimesheetEntry entry = findEntity(entryId);
        ensureOwnerAndEditable(emp, entry);
        timesheetRepository.delete(entry);
    }

    @Transactional
    public List<TimesheetEntryResponse> submitWeek(UserPrincipal principal, LocalDate weekStart) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        LocalDate start = normalizeWeekStart(weekStart);
        LocalDate end = start.plusDays(6);

        List<TimesheetEntry> entries = timesheetRepository
                .findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAscCreatedAtAsc(emp.getId(), start, end);

        List<TimesheetEntry> submittable = entries.stream()
                .filter(e -> e.getStatus() == TimesheetStatus.DRAFT || e.getStatus() == TimesheetStatus.REJECTED)
                .toList();

        if (submittable.isEmpty()) {
            throw new BusinessRuleException("No DRAFT or REJECTED timesheet entries found for this week to submit.");
        }

        for (TimesheetEntry entry : submittable) {
            entry.setStatus(TimesheetStatus.SUBMITTED);
            entry.setReviewComment(null);
        }
        return timesheetRepository.saveAll(submittable).stream()
                .map(TimesheetEntryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TimesheetEntryResponse> getTeamTimesheets(UserPrincipal principal, TimesheetStatus status) {
        boolean isOrgWide = principal.getRoleNames().contains("ADMIN")
                || principal.getRoleNames().contains("FINANCE")
                || principal.getRoleNames().contains("HR");

        List<TimesheetEntry> entries;
        if (isOrgWide) {
            entries = timesheetRepository.findAllByOrderByWorkDateDescCreatedAtDesc();
        } else {
            Employee manager = employeeService.findEntityByUserId(principal.getId());
            List<UUID> reportIds = employeeService.findDirectReportIds(manager.getId());
            if (reportIds.isEmpty()) {
                return List.of();
            }
            entries = timesheetRepository.findByEmployeeIdInOrderByWorkDateDescCreatedAtDesc(reportIds);
        }

        return entries.stream()
                .filter(e -> status == null || e.getStatus() == status)
                .map(TimesheetEntryResponse::from)
                .toList();
    }

    @Transactional
    public TimesheetEntryResponse approve(UserPrincipal principal, UUID entryId, String comment) {
        Employee reviewer = employeeService.findEntityByUserId(principal.getId());
        TimesheetEntry entry = findEntity(entryId);
        verifyCanReview(principal, reviewer, entry);

        if (entry.getStatus() != TimesheetStatus.SUBMITTED) {
            throw new BusinessRuleException("Only SUBMITTED timesheet entries can be approved.");
        }

        entry.setStatus(TimesheetStatus.APPROVED);
        entry.setReviewer(reviewer);
        entry.setReviewComment(comment != null ? comment.trim() : null);
        entry.setReviewedAt(Instant.now());
        return TimesheetEntryResponse.from(timesheetRepository.save(entry));
    }

    @Transactional
    public TimesheetEntryResponse reject(UserPrincipal principal, UUID entryId, String comment) {
        Employee reviewer = employeeService.findEntityByUserId(principal.getId());
        TimesheetEntry entry = findEntity(entryId);
        verifyCanReview(principal, reviewer, entry);

        if (entry.getStatus() != TimesheetStatus.SUBMITTED) {
            throw new BusinessRuleException("Only SUBMITTED timesheet entries can be rejected.");
        }

        entry.setStatus(TimesheetStatus.REJECTED);
        entry.setReviewer(reviewer);
        entry.setReviewComment(comment != null ? comment.trim() : null);
        entry.setReviewedAt(Instant.now());
        return TimesheetEntryResponse.from(timesheetRepository.save(entry));
    }

    @Transactional(readOnly = true)
    public List<TimesheetEntry> findUnbilledApprovedBillableEntries(
            UUID clientId, UUID projectId, LocalDate from, LocalDate to) {
        return timesheetRepository
                .findByProjectClientIdAndStatusAndBillableTrueAndWorkDateBetween(
                        clientId, TimesheetStatus.APPROVED, from, to)
                .stream()
                .filter(e -> e.getInvoiceId() == null)
                .filter(e -> projectId == null || projectId.equals(e.getProject().getId()))
                .toList();
    }

    @Transactional
    public void markEntriesInvoiced(List<TimesheetEntry> entries, UUID invoiceId) {
        for (TimesheetEntry entry : entries) {
            entry.setStatus(TimesheetStatus.INVOICED);
            entry.setInvoiceId(invoiceId);
        }
        timesheetRepository.saveAll(entries);
    }

    @Transactional(readOnly = true)
    public List<TimesheetEntry> findEntriesInDateRange(LocalDate from, LocalDate to) {
        return timesheetRepository.findByWorkDateBetween(from, to);
    }

    private void ensureOwnerAndEditable(Employee emp, TimesheetEntry entry) {
        if (!entry.getEmployee().getId().equals(emp.getId())) {
            throw new AccessDeniedException("You can only modify your own timesheet entries.");
        }
        if (entry.getStatus() != TimesheetStatus.DRAFT && entry.getStatus() != TimesheetStatus.REJECTED) {
            throw new BusinessRuleException(
                    "Timesheet entry in status " + entry.getStatus() + " cannot be edited or deleted.");
        }
    }

    private void verifyCanReview(UserPrincipal principal, Employee reviewer, TimesheetEntry entry) {
        boolean isAdmin = principal.getRoleNames().contains("ADMIN");
        boolean isDirectManager = entry.getEmployee().getReportingManager() != null
                && entry.getEmployee().getReportingManager().getId().equals(reviewer.getId());
        if (!isAdmin && entry.getEmployee().getId().equals(reviewer.getId())) {
            throw new BusinessRuleException("You cannot approve or reject your own timesheet.");
        }
        if (!isAdmin && !isDirectManager) {
            throw new AccessDeniedException("Only the reporting manager or Admin can review this timesheet.");
        }
    }

    private void validateDailyHoursCap(UUID employeeId, LocalDate workDate, BigDecimal newHours, UUID excludeId) {
        BigDecimal existingHours = timesheetRepository.findByEmployeeIdAndWorkDate(employeeId, workDate).stream()
                .filter(e -> excludeId == null || !excludeId.equals(e.getId()))
                .map(TimesheetEntry::getHours)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (existingHours.add(newHours).compareTo(MAX_DAILY_HOURS) > 0) {
            throw new BusinessRuleException(
                    "Total logged hours for " + workDate + " cannot exceed 24.00 hours (currently " + existingHours + "h).");
        }
    }

    private LocalDate normalizeWeekStart(LocalDate date) {
        LocalDate base = (date != null) ? date : LocalDate.now(ZoneOffset.UTC);
        return base.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private TimesheetEntry findEntity(UUID id) {
        return timesheetRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Timesheet entry not found: " + id));
    }
}
