package com.openorg.hrms.employee.service;

import com.openorg.hrms.department.service.DepartmentService;
import com.openorg.hrms.department.service.DesignationService;
import com.openorg.hrms.employee.dto.CreateEmployeeRequest;
import com.openorg.hrms.employee.dto.EmployeeResponse;
import com.openorg.hrms.employee.dto.OrgTreeNode;
import com.openorg.hrms.employee.dto.UpdateEmployeeRequest;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.EmploymentStatus;
import com.openorg.hrms.employee.repository.EmployeeRepository;
import com.openorg.hrms.shared.event.EmployeeOnboardedEvent;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.dto.CreateUserRequest;
import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.model.User;
import com.openorg.hrms.user.security.UserPrincipal;
import com.openorg.hrms.user.service.UserService;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final DepartmentService departmentService;
    private final DesignationService designationService;
    private final UserService userService;
    private final ApplicationEventPublisher eventPublisher;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            DepartmentService departmentService,
            DesignationService designationService,
            UserService userService,
            ApplicationEventPublisher eventPublisher) {
        this.employeeRepository = employeeRepository;
        this.departmentService = departmentService;
        this.designationService = designationService;
        this.userService = userService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public List<EmployeeResponse> listEmployees(String query, UUID departmentId, EmploymentStatus status) {
        String needle = (query != null && !query.isBlank()) ? query.trim().toLowerCase() : null;
        return employeeRepository.findAll().stream()
                .filter(e -> departmentId == null
                        || (e.getDepartment() != null && departmentId.equals(e.getDepartment().getId())))
                .filter(e -> status == null || e.getEmploymentStatus() == status)
                .filter(e -> needle == null
                        || e.getFullName().toLowerCase().contains(needle)
                        || e.getWorkEmail().toLowerCase().contains(needle)
                        || e.getEmployeeCode().toLowerCase().contains(needle))
                .sorted(Comparator.comparing(Employee::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(EmployeeResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getById(UUID id) {
        return EmployeeResponse.from(findEntityById(id));
    }

    @Transactional(readOnly = true)
    public Employee findEntityById(UUID id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + id));
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getMyProfile(UUID userId) {
        return EmployeeResponse.from(findEntityByUserId(userId));
    }

    @Transactional
    public EmployeeResponse updateMyPhone(UUID userId, String phone) {
        Employee emp = findEntityByUserId(userId);
        emp.setPhone(phone != null ? phone.trim() : null);
        return EmployeeResponse.from(employeeRepository.save(emp));
    }

    @Transactional(readOnly = true)
    public Employee findEntityByUserId(UUID userId) {
        return employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new BusinessRuleException("No employee profile is linked to this user account."));
    }

    @Transactional(readOnly = true)
    public List<UUID> findDirectReportIds(UUID managerEmployeeId) {
        return employeeRepository.findByReportingManagerId(managerEmployeeId).stream()
                .map(Employee::getId)
                .toList();
    }

    @Transactional
    public Employee createEntity(CreateEmployeeRequest request) {
        String code = request.employeeCode().trim().toUpperCase();
        String email = request.workEmail().trim().toLowerCase();

        if (employeeRepository.existsByEmployeeCodeIgnoreCase(code)) {
            throw new ConflictException("Employee code '" + code + "' already exists.");
        }
        if (employeeRepository.existsByWorkEmailIgnoreCase(email)) {
            throw new ConflictException("Work email '" + email + "' is already assigned to another employee.");
        }

        Employee emp = new Employee();
        emp.setEmployeeCode(code);
        emp.setFirstName(request.firstName().trim());
        emp.setLastName(request.lastName().trim());
        emp.setWorkEmail(email);
        emp.setPhone(request.phone() != null ? request.phone().trim() : null);
        emp.setEmploymentType(request.employmentType());
        emp.setEmploymentStatus(EmploymentStatus.ACTIVE);
        emp.setJoinDate(request.joinDate());

        if (request.departmentId() != null) {
            emp.setDepartment(departmentService.findEntityById(request.departmentId()));
        }
        if (request.designationId() != null) {
            emp.setDesignation(designationService.findEntityById(request.designationId()));
        }
        if (request.reportingManagerId() != null) {
            emp.setReportingManager(findEntityById(request.reportingManagerId()));
        }

        User linkedUser = resolveLinkedUser(request, email);
        emp.setUser(linkedUser);

        return employeeRepository.save(emp);
    }

    @Transactional
    public EmployeeResponse create(CreateEmployeeRequest request, UserPrincipal principal) {
        if (Boolean.TRUE.equals(request.createUserAccount())
                && request.userRoles() != null
                && request.userRoles().contains(RoleName.ADMIN)
                && (principal == null || !principal.getRoleNames().contains("ADMIN"))) {
            throw new AccessDeniedException("Only an ADMIN can assign the ADMIN role.");
        }
        Employee saved = createEntity(request);

        boolean shouldSendEmail = Boolean.TRUE.equals(request.createUserAccount())
                && !Boolean.FALSE.equals(request.sendWelcomeEmail())
                && request.initialPassword() != null
                && !request.initialPassword().isBlank()
                && eventPublisher != null;

        if (shouldSendEmail) {
            Set<String> roleNames = (request.userRoles() != null && !request.userRoles().isEmpty())
                    ? request.userRoles().stream().map(Enum::name).collect(Collectors.toCollection(LinkedHashSet::new))
                    : Set.of(RoleName.EMPLOYEE.name());
            eventPublisher.publishEvent(new EmployeeOnboardedEvent(
                    saved.getEmployeeCode(),
                    saved.getFullName(),
                    saved.getWorkEmail(),
                    request.initialPassword(),
                    roleNames));
        }

        return EmployeeResponse.from(saved);
    }

    @Transactional
    public EmployeeResponse update(UUID id, UpdateEmployeeRequest request) {
        Employee emp = findEntityById(id);

        Employee newManager = null;
        if (request.reportingManagerId() != null) {
            newManager = findEntityById(request.reportingManagerId());
            validateNoManagerCycle(id, newManager);
        }

        emp.setFirstName(request.firstName().trim());
        emp.setLastName(request.lastName().trim());
        emp.setPhone(request.phone() != null ? request.phone().trim() : null);
        emp.setDepartment(request.departmentId() != null
                ? departmentService.findEntityById(request.departmentId())
                : null);
        emp.setDesignation(request.designationId() != null
                ? designationService.findEntityById(request.designationId())
                : null);
        emp.setReportingManager(newManager);
        emp.setEmploymentType(request.employmentType());
        emp.setEmploymentStatus(request.employmentStatus());
        emp.setJoinDate(request.joinDate());
        emp.setExitDate(request.exitDate());

        return EmployeeResponse.from(employeeRepository.save(emp));
    }

    @Transactional
    public EmployeeResponse assignReportingManager(UUID employeeId, UUID reportingManagerId) {
        Employee emp = findEntityById(employeeId);
        if (reportingManagerId == null) {
            emp.setReportingManager(null);
            return EmployeeResponse.from(employeeRepository.save(emp));
        }
        Employee candidateManager = findEntityById(reportingManagerId);
        validateNoManagerCycle(employeeId, candidateManager);
        emp.setReportingManager(candidateManager);
        return EmployeeResponse.from(employeeRepository.save(emp));
    }

    /**
     * Builds the full reporting hierarchy in O(n) time using Java Streams groupingBy
     * without triggering N+1 database queries.
     */
    @Transactional(readOnly = true)
    public List<OrgTreeNode> getOrgTree() {
        List<Employee> allEmployees = employeeRepository.findAll();
        return assembleOrgTree(allEmployees);
    }

    public List<OrgTreeNode> assembleOrgTree(List<Employee> employees) {
        Map<Optional<UUID>, List<Employee>> byManager = employees.stream()
                .collect(Collectors.groupingBy(e -> Optional.ofNullable(e.getReportingManager())
                        .map(Employee::getId)));
        return buildOrgSubtree(Optional.empty(), byManager, new HashSet<>());
    }

    public void validateNoManagerCycle(UUID employeeId, Employee candidateManager) {
        Set<UUID> visited = new HashSet<>();
        Employee current = candidateManager;
        while (current != null) {
            UUID currentId = current.getId();
            if (employeeId.equals(currentId)) {
                throw new BusinessRuleException(
                        "Circular reporting hierarchy detected: an employee cannot report to themselves or their subordinate.");
            }
            if (!visited.add(currentId)) {
                throw new BusinessRuleException("Existing circular reporting chain detected.");
            }
            current = current.getReportingManager();
        }
    }

    private User resolveLinkedUser(CreateEmployeeRequest request, String workEmail) {
        if (request.userId() != null) {
            if (employeeRepository.existsByUserId(request.userId())) {
                throw new ConflictException("The selected user account is already linked to another employee.");
            }
            return userService.findEntityById(request.userId());
        }
        if (Boolean.TRUE.equals(request.createUserAccount())) {
            if (request.initialPassword() == null || request.initialPassword().isBlank()) {
                throw new BusinessRuleException("Initial password is required when creating a user account.");
            }
            Set<RoleName> roles = (request.userRoles() == null || request.userRoles().isEmpty())
                    ? Set.of(RoleName.EMPLOYEE)
                    : request.userRoles();
            return userService.createUserEntity(new CreateUserRequest(
                    workEmail,
                    request.initialPassword(),
                    request.firstName().trim() + " " + request.lastName().trim(),
                    roles));
        }
        return null;
    }

    private List<OrgTreeNode> buildOrgSubtree(
            Optional<UUID> managerKey,
            Map<Optional<UUID>, List<Employee>> byManager,
            Set<UUID> pathVisited) {
        return byManager.getOrDefault(managerKey, List.of()).stream()
                .sorted(Comparator.comparing(Employee::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(emp -> {
                    String avatarUrl = emp.getUser() != null ? emp.getUser().buildAvatarUrl() : null;
                    if (!pathVisited.add(emp.getId())) {
                        return new OrgTreeNode(
                                emp.getId(),
                                emp.getEmployeeCode(),
                                emp.getFullName(),
                                emp.getWorkEmail(),
                                avatarUrl,
                                emp.getDepartment() != null ? emp.getDepartment().getName() : null,
                                emp.getDesignation() != null ? emp.getDesignation().getTitle() : null,
                                emp.getEmploymentStatus(),
                                List.of());
                    }
                    List<OrgTreeNode> children = buildOrgSubtree(Optional.of(emp.getId()), byManager, pathVisited);
                    pathVisited.remove(emp.getId());
                    return new OrgTreeNode(
                            emp.getId(),
                            emp.getEmployeeCode(),
                            emp.getFullName(),
                            emp.getWorkEmail(),
                            avatarUrl,
                            emp.getDepartment() != null ? emp.getDepartment().getName() : null,
                            emp.getDesignation() != null ? emp.getDesignation().getTitle() : null,
                            emp.getEmploymentStatus(),
                            children);
                })
                .toList();
    }
}
