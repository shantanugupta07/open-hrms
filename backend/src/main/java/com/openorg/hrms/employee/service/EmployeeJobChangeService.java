package com.openorg.hrms.employee.service;

import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.model.Designation;
import com.openorg.hrms.department.service.DepartmentService;
import com.openorg.hrms.department.service.DesignationService;
import com.openorg.hrms.employee.dto.JobChangeDtos.JobChangeResponse;
import com.openorg.hrms.employee.dto.JobChangeDtos.PromoteDemoteRequest;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.EmployeeJobChange;
import com.openorg.hrms.employee.repository.EmployeeJobChangeRepository;
import com.openorg.hrms.employee.repository.EmployeeRepository;
import com.openorg.hrms.shared.event.EmployeeSalaryRevisionEvent;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeJobChangeService {

    private static final Logger log = LoggerFactory.getLogger(EmployeeJobChangeService.class);

    private final EmployeeRepository employeeRepository;
    private final EmployeeJobChangeRepository jobChangeRepository;
    private final EmployeeService employeeService;
    private final DepartmentService departmentService;
    private final DesignationService designationService;
    private final ApplicationEventPublisher eventPublisher;

    public EmployeeJobChangeService(
            EmployeeRepository employeeRepository,
            EmployeeJobChangeRepository jobChangeRepository,
            EmployeeService employeeService,
            DepartmentService departmentService,
            DesignationService designationService,
            ApplicationEventPublisher eventPublisher) {
        this.employeeRepository = employeeRepository;
        this.jobChangeRepository = jobChangeRepository;
        this.employeeService = employeeService;
        this.departmentService = departmentService;
        this.designationService = designationService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public JobChangeResponse recordJobChange(UUID employeeId, PromoteDemoteRequest req, String actorEmail) {
        Employee emp = employeeService.findEntityById(employeeId);

        Designation prevDesig = emp.getDesignation();
        Department prevDept = emp.getDepartment();

        Designation newDesig = (req.newDesignationId() != null)
                ? designationService.findEntityById(req.newDesignationId())
                : prevDesig;
        Department newDept = (req.newDepartmentId() != null)
                ? departmentService.findEntityById(req.newDepartmentId())
                : prevDept;

        boolean desigChanged = !Objects.equals(
                prevDesig != null ? prevDesig.getId() : null,
                newDesig != null ? newDesig.getId() : null);
        boolean deptChanged = !Objects.equals(
                prevDept != null ? prevDept.getId() : null,
                newDept != null ? newDept.getId() : null);
        boolean salaryChanged = req.newBaseSalary() != null;

        if (!desigChanged && !deptChanged && !salaryChanged && req.newReportingManagerId() == null) {
            throw new BusinessRuleException(
                    "Select a new designation, department, reporting manager, or base salary to record a job change.");
        }

        if (req.newReportingManagerId() != null) {
            Employee candidateManager = employeeService.findEntityById(req.newReportingManagerId());
            employeeService.validateNoManagerCycle(emp.getId(), candidateManager);
            emp.setReportingManager(candidateManager);
        }

        emp.setDesignation(newDesig);
        emp.setDepartment(newDept);
        employeeRepository.save(emp);

        BigDecimal prevBaseSalary = null;
        if (salaryChanged) {
            EmployeeSalaryRevisionEvent event =
                    new EmployeeSalaryRevisionEvent(emp.getId(), req.newBaseSalary(), req.effectiveDate());
            eventPublisher.publishEvent(event);
            prevBaseSalary = event.getPreviousBaseSalary();
        }

        EmployeeJobChange history = new EmployeeJobChange();
        history.setEmployee(emp);
        history.setChangeType(req.changeType());
        history.setPreviousDesignation(prevDesig);
        history.setNewDesignation(newDesig);
        history.setPreviousDepartment(prevDept);
        history.setNewDepartment(newDept);
        history.setPreviousBaseSalary(prevBaseSalary);
        history.setNewBaseSalary(req.newBaseSalary());
        history.setEffectiveDate(req.effectiveDate());
        history.setReason(req.reason() != null ? req.reason().trim() : null);

        EmployeeJobChange saved = jobChangeRepository.save(history);
        log.info("Actor '{}' recorded {} for employee '{}' ({} -> {}).",
                actorEmail, req.changeType(), emp.getEmployeeCode(),
                prevDesig != null ? prevDesig.getTitle() : "None",
                newDesig != null ? newDesig.getTitle() : "None");

        return JobChangeResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<JobChangeResponse> listHistory(UUID employeeId) {
        employeeService.findEntityById(employeeId);
        return jobChangeRepository.findByEmployeeIdOrderByEffectiveDateDescCreatedAtDesc(employeeId).stream()
                .map(JobChangeResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<JobChangeResponse> listMyHistory(UUID userId) {
        Employee emp = employeeService.findEntityByUserId(userId);
        return jobChangeRepository.findByEmployeeIdOrderByEffectiveDateDescCreatedAtDesc(emp.getId()).stream()
                .map(JobChangeResponse::from)
                .toList();
    }
}
