package com.openorg.hrms.employee.service;

import com.openorg.hrms.employee.dto.ResignationDtos.*;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.EmploymentStatus;
import com.openorg.hrms.employee.model.ResignationRequest;
import com.openorg.hrms.employee.model.ResignationStatus;
import com.openorg.hrms.employee.repository.EmployeeRepository;
import com.openorg.hrms.employee.repository.ResignationRequestRepository;
import com.openorg.hrms.shared.event.EmployeeOffboardedEvent;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.security.UserPrincipal;
import com.openorg.hrms.user.service.UserService;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResignationService {

    private static final Logger log = LoggerFactory.getLogger(ResignationService.class);
    private static final Set<ResignationStatus> OPEN_STATUSES = Set.of(
            ResignationStatus.PENDING_MANAGER, ResignationStatus.PENDING_HR);

    private final ResignationRequestRepository resignationRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeService employeeService;
    private final UserService userService;
    private final ApplicationEventPublisher eventPublisher;

    public ResignationService(
            ResignationRequestRepository resignationRepository,
            EmployeeRepository employeeRepository,
            EmployeeService employeeService,
            UserService userService,
            ApplicationEventPublisher eventPublisher) {
        this.resignationRepository = resignationRepository;
        this.employeeRepository = employeeRepository;
        this.employeeService = employeeService;
        this.userService = userService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public ResignationResponse submitMyResignation(UserPrincipal principal, SubmitResignationRequest req) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());

        if (emp.getEmploymentStatus() == EmploymentStatus.RESIGNED
                || emp.getEmploymentStatus() == EmploymentStatus.TERMINATED) {
            throw new BusinessRuleException("Your employment record is already marked as " + emp.getEmploymentStatus() + ".");
        }

        if (resignationRepository.existsByEmployeeIdAndStatusIn(emp.getId(), OPEN_STATUSES)) {
            throw new ConflictException("You already have an active resignation request awaiting review.");
        }

        ResignationRequest entity = new ResignationRequest();
        entity.setEmployee(emp);
        entity.setRequestedLastWorkingDate(req.requestedLastWorkingDate());
        entity.setReason(req.reason().trim());
        // If employee has a reporting manager, Stage 1 is Manager; otherwise skip directly to HR
        entity.setStatus(emp.getReportingManager() != null
                ? ResignationStatus.PENDING_MANAGER
                : ResignationStatus.PENDING_HR);

        ResignationRequest saved = resignationRepository.save(entity);
        log.info("Employee '{}' submitted resignation (status={}, requestedLwd={}).",
                emp.getEmployeeCode(), saved.getStatus(), saved.getRequestedLastWorkingDate());
        return ResignationResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ResignationResponse> listMyResignations(UserPrincipal principal) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        return resignationRepository.findByEmployeeIdOrderByCreatedAtDesc(emp.getId()).stream()
                .map(ResignationResponse::from)
                .toList();
    }

    @Transactional
    public ResignationResponse withdrawMyResignation(UserPrincipal principal, UUID requestId) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        ResignationRequest req = findEntity(requestId);

        if (!req.getEmployee().getId().equals(emp.getId())) {
            throw new AccessDeniedException("You can only withdraw your own resignation request.");
        }
        if (!OPEN_STATUSES.contains(req.getStatus())) {
            throw new BusinessRuleException("Only pending resignation requests can be withdrawn.");
        }

        req.setStatus(ResignationStatus.WITHDRAWN);
        return ResignationResponse.from(resignationRepository.save(req));
    }

    @Transactional(readOnly = true)
    public List<ResignationResponse> listReviewQueue(UserPrincipal principal) {
        boolean isHrOrAdmin = principal.getRoleNames().contains("ADMIN")
                || principal.getRoleNames().contains("HR");
        if (isHrOrAdmin) {
            return resignationRepository.findAllByOrderByCreatedAtDesc().stream()
                    .map(ResignationResponse::from)
                    .toList();
        }
        Employee manager = employeeService.findEntityByUserId(principal.getId());
        return resignationRepository.findByEmployeeReportingManagerIdOrderByCreatedAtDesc(manager.getId()).stream()
                .map(ResignationResponse::from)
                .toList();
    }

    @Transactional
    public ResignationResponse managerApprove(UserPrincipal principal, UUID requestId, String comment) {
        ResignationRequest req = findEntity(requestId);
        Employee reviewer = employeeService.findEntityByUserId(principal.getId());

        if (req.getStatus() != ResignationStatus.PENDING_MANAGER) {
            throw new BusinessRuleException(
                    "Resignation is not awaiting manager approval (current status: " + req.getStatus() + ").");
        }
        verifyManagerAuthority(principal, reviewer, req);

        req.setStatus(ResignationStatus.PENDING_HR);
        req.setManagerReviewer(reviewer);
        req.setManagerComment(cleanComment(comment));
        req.setManagerReviewedAt(Instant.now());

        ResignationRequest saved = resignationRepository.save(req);
        log.info("Manager '{}' approved resignation '{}' for '{}'; forwarded to HR.",
                reviewer.getEmployeeCode(), saved.getId(), req.getEmployee().getEmployeeCode());
        return ResignationResponse.from(saved);
    }

    @Transactional
    public ResignationResponse managerReject(UserPrincipal principal, UUID requestId, String comment) {
        ResignationRequest req = findEntity(requestId);
        Employee reviewer = employeeService.findEntityByUserId(principal.getId());

        if (req.getStatus() != ResignationStatus.PENDING_MANAGER) {
            throw new BusinessRuleException(
                    "Resignation is not awaiting manager approval (current status: " + req.getStatus() + ").");
        }
        verifyManagerAuthority(principal, reviewer, req);

        req.setStatus(ResignationStatus.REJECTED);
        req.setManagerReviewer(reviewer);
        req.setManagerComment(cleanComment(comment));
        req.setManagerReviewedAt(Instant.now());

        return ResignationResponse.from(resignationRepository.save(req));
    }

    @Transactional
    public ResignationResponse hrApproveFinal(
            UserPrincipal principal, UUID requestId, HrFinalDecisionRequest decision) {
        ResignationRequest req = findEntity(requestId);
        Employee hrReviewer = employeeService.findEntityByUserId(principal.getId());

        if (req.getStatus() != ResignationStatus.PENDING_HR) {
            throw new BusinessRuleException(
                    "HR final approval requires manager approval first (current status: " + req.getStatus() + ").");
        }

        LocalDate exitDate = (decision != null && decision.finalLastWorkingDate() != null)
                ? decision.finalLastWorkingDate()
                : req.getRequestedLastWorkingDate();

        req.setStatus(ResignationStatus.APPROVED);
        req.setFinalLastWorkingDate(exitDate);
        req.setHrReviewer(hrReviewer);
        req.setHrComment(decision != null ? cleanComment(decision.comment()) : null);
        req.setHrReviewedAt(Instant.now());
        ResignationRequest saved = resignationRepository.save(req);

        // 1. Mark Employee as RESIGNED with final exit date
        Employee emp = req.getEmployee();
        emp.setEmploymentStatus(EmploymentStatus.RESIGNED);
        emp.setExitDate(exitDate);
        employeeRepository.save(emp);

        // 2. Deactivate user login & revoke all active refresh tokens
        if (emp.getUser() != null) {
            userService.deactivateForResignation(emp.getUser().getId());
        }

        // 3. Publish internal event so Project & Payroll deactivate allocations and salary structure
        eventPublisher.publishEvent(new EmployeeOffboardedEvent(emp.getId(), exitDate));

        log.info("HR '{}' gave final approval on resignation '{}' for '{}'. Employee marked RESIGNED & login deactivated.",
                hrReviewer.getEmployeeCode(), saved.getId(), emp.getEmployeeCode());
        return ResignationResponse.from(saved);
    }

    @Transactional
    public ResignationResponse hrReject(UserPrincipal principal, UUID requestId, String comment) {
        ResignationRequest req = findEntity(requestId);
        Employee hrReviewer = employeeService.findEntityByUserId(principal.getId());

        if (req.getStatus() != ResignationStatus.PENDING_HR) {
            throw new BusinessRuleException(
                    "Resignation is not awaiting HR final decision (current status: " + req.getStatus() + ").");
        }

        req.setStatus(ResignationStatus.REJECTED);
        req.setHrReviewer(hrReviewer);
        req.setHrComment(cleanComment(comment));
        req.setHrReviewedAt(Instant.now());

        return ResignationResponse.from(resignationRepository.save(req));
    }

    private void verifyManagerAuthority(UserPrincipal principal, Employee reviewer, ResignationRequest req) {
        if (principal.getRoleNames().contains("ADMIN")) {
            return;
        }
        Employee reportingMgr = req.getEmployee().getReportingManager();
        if (reportingMgr == null || !reportingMgr.getId().equals(reviewer.getId())) {
            throw new AccessDeniedException("Only the employee's reporting manager or Admin can review Stage 1.");
        }
    }

    private ResignationRequest findEntity(UUID id) {
        return resignationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resignation request not found: " + id));
    }

    private String cleanComment(String comment) {
        return (comment != null && !comment.isBlank()) ? comment.trim() : null;
    }
}
