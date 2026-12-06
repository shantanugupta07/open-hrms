package com.openorg.hrms.employee.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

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
import com.openorg.hrms.user.model.Role;
import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.model.User;
import com.openorg.hrms.user.security.UserPrincipal;
import com.openorg.hrms.user.service.UserService;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;

class ResignationServiceTest {

    private ResignationRequestRepository resignationRepository;
    private EmployeeRepository employeeRepository;
    private EmployeeService employeeService;
    private UserService userService;
    private ApplicationEventPublisher eventPublisher;
    private ResignationService service;

    @BeforeEach
    void setUp() {
        resignationRepository = mock(ResignationRequestRepository.class);
        employeeRepository = mock(EmployeeRepository.class);
        employeeService = mock(EmployeeService.class);
        userService = mock(UserService.class);
        eventPublisher = mock(ApplicationEventPublisher.class);
        service = new ResignationService(
                resignationRepository, employeeRepository, employeeService, userService, eventPublisher);
        when(resignationRepository.save(any(ResignationRequest.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void enforcesTwoStageSequenceAndOffboardsOnHrFinalApproval() {
        Employee mgr = employee("EMP-MGR", "Rohan", "Kulkarni", null);
        Employee hr = employee("EMP-HR", "Priya", "Nair", null);
        Employee emp = employee("EMP-BOB", "Bob", "Martinez", mgr);

        UserPrincipal empPrincipal = principal(emp.getUser().getId(), Set.of("EMPLOYEE"));
        UserPrincipal mgrPrincipal = principal(mgr.getUser().getId(), Set.of("MANAGER", "EMPLOYEE"));
        UserPrincipal hrPrincipal = principal(hr.getUser().getId(), Set.of("HR", "EMPLOYEE"));

        when(employeeService.findEntityByUserId(emp.getUser().getId())).thenReturn(emp);
        when(employeeService.findEntityByUserId(mgr.getUser().getId())).thenReturn(mgr);
        when(employeeService.findEntityByUserId(hr.getUser().getId())).thenReturn(hr);
        when(resignationRepository.existsByEmployeeIdAndStatusIn(eq(emp.getId()), any())).thenReturn(false);

        // 1. Employee submits -> PENDING_MANAGER
        ResignationResponse submitted = service.submitMyResignation(
                empPrincipal, new SubmitResignationRequest(LocalDate.of(2027, 1, 5), "Pursuing higher studies"));
        assertThat(submitted.status()).isEqualTo(ResignationStatus.PENDING_MANAGER);

        ResignationRequest stored = new ResignationRequest();
        stored.setId(UUID.randomUUID());
        stored.setEmployee(emp);
        stored.setRequestedLastWorkingDate(LocalDate.of(2027, 1, 5));
        stored.setReason("Pursuing higher studies");
        stored.setStatus(ResignationStatus.PENDING_MANAGER);
        when(resignationRepository.findById(stored.getId())).thenReturn(Optional.of(stored));

        // 2. HR cannot final-approve before manager approves
        assertThatThrownBy(() -> service.hrApproveFinal(hrPrincipal, stored.getId(), null))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("manager approval first");

        // 3. Manager approves -> PENDING_HR
        ResignationResponse afterMgr = service.managerApprove(mgrPrincipal, stored.getId(), "Handover planned");
        assertThat(afterMgr.status()).isEqualTo(ResignationStatus.PENDING_HR);
        assertThat(afterMgr.managerReviewerName()).isEqualTo("Rohan Kulkarni");

        // 4. HR gives final approval -> APPROVED, RESIGNED, user deactivated, event published
        ResignationResponse afterHr = service.hrApproveFinal(
                hrPrincipal,
                stored.getId(),
                new HrFinalDecisionRequest(LocalDate.of(2027, 1, 10), "Exit checklist completed"));

        assertThat(afterHr.status()).isEqualTo(ResignationStatus.APPROVED);
        assertThat(afterHr.finalLastWorkingDate()).isEqualTo(LocalDate.of(2027, 1, 10));
        assertThat(emp.getEmploymentStatus()).isEqualTo(EmploymentStatus.RESIGNED);
        assertThat(emp.getExitDate()).isEqualTo(LocalDate.of(2027, 1, 10));
        verify(employeeRepository).save(emp);
        verify(userService).deactivateForResignation(emp.getUser().getId());
        verify(eventPublisher).publishEvent(any(EmployeeOffboardedEvent.class));
    }

    @Test
    void blocksDuplicateOpenResignationsAndUnauthorizedManagerReview() {
        Employee mgr = employee("EMP-MGR", "Rohan", "Kulkarni", null);
        Employee otherMgr = employee("EMP-MGR2", "Maya", "Deshmukh", null);
        Employee emp = employee("EMP-BOB", "Bob", "Martinez", mgr);

        UserPrincipal empPrincipal = principal(emp.getUser().getId(), Set.of("EMPLOYEE"));
        UserPrincipal otherMgrPrincipal = principal(otherMgr.getUser().getId(), Set.of("MANAGER"));

        when(employeeService.findEntityByUserId(emp.getUser().getId())).thenReturn(emp);
        when(employeeService.findEntityByUserId(otherMgr.getUser().getId())).thenReturn(otherMgr);
        when(resignationRepository.existsByEmployeeIdAndStatusIn(eq(emp.getId()), any())).thenReturn(true);

        assertThatThrownBy(() -> service.submitMyResignation(
                empPrincipal, new SubmitResignationRequest(LocalDate.of(2027, 1, 5), "Duplicate")))
                .isInstanceOf(ConflictException.class);

        ResignationRequest stored = new ResignationRequest();
        stored.setId(UUID.randomUUID());
        stored.setEmployee(emp);
        stored.setStatus(ResignationStatus.PENDING_MANAGER);
        when(resignationRepository.findById(stored.getId())).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.managerApprove(otherMgrPrincipal, stored.getId(), "Nope"))
                .isInstanceOf(AccessDeniedException.class);
    }

    private Employee employee(String code, String first, String last, Employee mgr) {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setEmail(code.toLowerCase() + "@openorg.com");
        u.setActive(true);

        Employee e = new Employee();
        e.setId(UUID.randomUUID());
        e.setEmployeeCode(code);
        e.setFirstName(first);
        e.setLastName(last);
        e.setWorkEmail(u.getEmail());
        e.setUser(u);
        e.setReportingManager(mgr);
        e.setEmploymentStatus(EmploymentStatus.ACTIVE);
        return e;
    }

    private UserPrincipal principal(UUID userId, Set<String> roleNames) {
        User u = new User();
        u.setId(userId);
        u.setEmail("test@openorg.com");
        u.setPasswordHash("pw");
        u.setFullName("Test User");
        u.setActive(true);
        Set<Role> roles = new HashSet<>();
        for (String rn : roleNames) {
            Role role = new Role();
            role.setName(RoleName.valueOf(rn));
            roles.add(role);
        }
        u.setRoles(roles);
        return new UserPrincipal(u);
    }
}
