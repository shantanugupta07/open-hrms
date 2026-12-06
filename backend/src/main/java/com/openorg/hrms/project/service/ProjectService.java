package com.openorg.hrms.project.service;

import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.service.EmployeeService;
import com.openorg.hrms.project.dto.ProjectDtos.*;
import com.openorg.hrms.project.model.*;
import com.openorg.hrms.project.repository.ProjectAllocationRepository;
import com.openorg.hrms.project.repository.ProjectRepository;
import com.openorg.hrms.shared.event.EmployeeOffboardedEvent;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.security.UserPrincipal;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final ProjectAllocationRepository allocationRepository;
    private final ClientService clientService;
    private final EmployeeService employeeService;

    public ProjectService(
            ProjectRepository projectRepository,
            ProjectAllocationRepository allocationRepository,
            ClientService clientService,
            EmployeeService employeeService) {
        this.projectRepository = projectRepository;
        this.allocationRepository = allocationRepository;
        this.clientService = clientService;
        this.employeeService = employeeService;
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> listProjects(UUID clientId, ProjectStatus status) {
        return projectRepository.findAll().stream()
                .filter(p -> clientId == null || p.getClient().getId().equals(clientId))
                .filter(p -> status == null || p.getStatus() == status)
                .sorted(Comparator.comparing(Project::getName, String.CASE_INSENSITIVE_ORDER))
                .map(ProjectResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> listMyProjects(UserPrincipal principal) {
        if (principal.getRoleNames().contains("ADMIN")) {
            return listProjects(null, ProjectStatus.ACTIVE);
        }
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        return allocationRepository.findByEmployeeIdAndActiveTrue(emp.getId()).stream()
                .map(ProjectAllocation::getProject)
                .filter(p -> p.getStatus() == ProjectStatus.ACTIVE)
                .sorted(Comparator.comparing(Project::getName, String.CASE_INSENSITIVE_ORDER))
                .map(ProjectResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MyProjectAllocationResponse> listMyAllocations(UserPrincipal principal) {
        Employee emp = employeeService.findEntityByUserId(principal.getId());
        return allocationRepository.findByEmployeeIdAndActiveTrue(emp.getId()).stream()
                .sorted(Comparator.comparing(a -> a.getProject().getName(), String.CASE_INSENSITIVE_ORDER))
                .map(MyProjectAllocationResponse::from)
                .toList();
    }

    @EventListener
    @Transactional
    public void onEmployeeOffboarded(EmployeeOffboardedEvent event) {
        List<ProjectAllocation> active = allocationRepository.findByEmployeeIdAndActiveTrue(event.getEmployeeId());
        for (ProjectAllocation alloc : active) {
            alloc.setActive(false);
            alloc.setEndDate(event.getExitDate());
        }
        allocationRepository.saveAll(active);
    }

    @Transactional(readOnly = true)
    public Project findEntityById(UUID id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + id));
    }

    @Transactional(readOnly = true)
    public ProjectResponse getById(UUID id) {
        return ProjectResponse.from(findEntityById(id));
    }

    @Transactional
    public Project createEntity(ProjectRequest req) {
        String code = req.code().trim().toUpperCase();
        if (projectRepository.existsByCodeIgnoreCase(code)) {
            throw new ConflictException("Project code '" + code + "' already exists.");
        }
        validateDates(req.startDate(), req.endDate());

        Project project = new Project();
        project.setClient(clientService.findEntityById(req.clientId()));
        project.setCode(code);
        project.setName(req.name().trim());
        project.setProjectType(req.projectType());
        project.setDefaultHourlyRate(req.projectType() == ProjectType.NON_BILLABLE
                ? BigDecimal.ZERO
                : (req.defaultHourlyRate() != null ? req.defaultHourlyRate() : BigDecimal.ZERO));
        project.setStartDate(req.startDate());
        project.setEndDate(req.endDate());
        project.setStatus(req.status() != null ? req.status() : ProjectStatus.ACTIVE);
        return projectRepository.save(project);
    }

    @Transactional
    public ProjectResponse create(ProjectRequest req) {
        return ProjectResponse.from(createEntity(req));
    }

    @Transactional
    public ProjectResponse update(UUID id, ProjectRequest req) {
        Project project = findEntityById(id);
        String code = req.code().trim().toUpperCase();
        projectRepository.findByCodeIgnoreCase(code)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Project code '" + code + "' already exists.");
                });
        validateDates(req.startDate(), req.endDate());

        project.setClient(clientService.findEntityById(req.clientId()));
        project.setCode(code);
        project.setName(req.name().trim());
        project.setProjectType(req.projectType());
        project.setDefaultHourlyRate(req.projectType() == ProjectType.NON_BILLABLE
                ? BigDecimal.ZERO
                : (req.defaultHourlyRate() != null ? req.defaultHourlyRate() : BigDecimal.ZERO));
        project.setStartDate(req.startDate());
        project.setEndDate(req.endDate());
        if (req.status() != null) {
            project.setStatus(req.status());
        }
        return ProjectResponse.from(projectRepository.save(project));
    }

    @Transactional(readOnly = true)
    public List<AllocationResponse> listAllocations(UUID projectId) {
        findEntityById(projectId);
        return allocationRepository.findByProjectId(projectId).stream()
                .sorted(Comparator.comparing(a -> a.getEmployee().getFullName(), String.CASE_INSENSITIVE_ORDER))
                .map(a -> AllocationResponse.from(a, resolveEffectiveHourlyRate(a.getProject(), a)))
                .toList();
    }

    @Transactional
    public AllocationResponse assignEmployee(UUID projectId, AllocationRequest req) {
        Project project = findEntityById(projectId);
        Employee employee = employeeService.findEntityById(req.employeeId());
        validateDates(req.startDate(), req.endDate());

        ProjectAllocation allocation = allocationRepository
                .findByProjectIdAndEmployeeId(projectId, employee.getId())
                .orElseGet(() -> {
                    ProjectAllocation created = new ProjectAllocation();
                    created.setProject(project);
                    created.setEmployee(employee);
                    return created;
                });

        allocation.setRoleOnProject(req.roleOnProject() != null ? req.roleOnProject().trim() : null);
        allocation.setOverrideHourlyRate(req.overrideHourlyRate());
        allocation.setAllocationPercent(req.allocationPercent() != null ? req.allocationPercent() : 100);
        allocation.setStartDate(req.startDate());
        allocation.setEndDate(req.endDate());
        allocation.setActive(req.active() == null || req.active());

        ProjectAllocation saved = allocationRepository.save(allocation);
        return AllocationResponse.from(saved, resolveEffectiveHourlyRate(project, saved));
    }

    @Transactional(readOnly = true)
    public boolean isEmployeeAllocated(UUID projectId, UUID employeeId) {
        return allocationRepository.existsByProjectIdAndEmployeeIdAndActiveTrue(projectId, employeeId);
    }

    @Transactional(readOnly = true)
    public ProjectAllocation findAllocationOrNull(UUID projectId, UUID employeeId) {
        return allocationRepository.findByProjectIdAndEmployeeId(projectId, employeeId).orElse(null);
    }

    /**
     * Rate card precedence:
     * 1. NON_BILLABLE projects always resolve to 0.00
     * 2. Employee-specific overrideHourlyRate (if present)
     * 3. Project defaultHourlyRate
     */
    public BigDecimal resolveEffectiveHourlyRate(Project project, ProjectAllocation allocation) {
        if (project.getProjectType() == ProjectType.NON_BILLABLE) {
            return BigDecimal.ZERO;
        }
        if (allocation != null && allocation.getOverrideHourlyRate() != null) {
            return allocation.getOverrideHourlyRate();
        }
        return project.getDefaultHourlyRate() != null ? project.getDefaultHourlyRate() : BigDecimal.ZERO;
    }

    private void validateDates(java.time.LocalDate start, java.time.LocalDate end) {
        if (start != null && end != null && end.isBefore(start)) {
            throw new BusinessRuleException("End date cannot be before start date.");
        }
    }
}
