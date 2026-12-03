package com.openorg.hrms.shared.seed;

import com.openorg.hrms.department.dto.DepartmentRequest;
import com.openorg.hrms.department.dto.DesignationRequest;
import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.model.Designation;
import com.openorg.hrms.department.service.DepartmentService;
import com.openorg.hrms.department.service.DesignationService;
import com.openorg.hrms.employee.dto.CreateEmployeeRequest;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.EmploymentType;
import com.openorg.hrms.employee.service.EmployeeService;
import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.service.UserService;
import java.time.LocalDate;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Optional demo data seeder controlled by SEED_DEMO_DATA=true.
 * Idempotently seeds an initial organization, users, departments, and 3-level reporting tree.
 */
@Component
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true")
public class DemoDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final UserService userService;
    private final DepartmentService departmentService;
    private final DesignationService designationService;
    private final EmployeeService employeeService;

    public DemoDataSeeder(
            UserService userService,
            DepartmentService departmentService,
            DesignationService designationService,
            EmployeeService employeeService) {
        this.userService = userService;
        this.departmentService = departmentService;
        this.designationService = designationService;
        this.employeeService = employeeService;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userService.countUsers() > 0) {
            log.info("DemoDataSeeder skipped: users already exist.");
            return;
        }

        log.info("SEED_DEMO_DATA=true — seeding Phase 1 demo organization, users, departments, and employees...");

        Department exec = departmentService.createEntity(
                new DepartmentRequest("EXEC", "Executive", "CC-100", null, true));
        Department eng = departmentService.createEntity(
                new DepartmentRequest("ENG", "Engineering", "CC-200", exec.getId(), true));
        Department platform = departmentService.createEntity(
                new DepartmentRequest("PLAT", "Platform Engineering", "CC-210", eng.getId(), true));
        Department hr = departmentService.createEntity(
                new DepartmentRequest("HR", "People Operations", "CC-300", exec.getId(), true));
        Department fin = departmentService.createEntity(
                new DepartmentRequest("FIN", "Finance & Billing", "CC-400", exec.getId(), true));

        Designation ceo = designationService.createEntity(
                new DesignationRequest("Chief Executive Officer", "L7", exec.getId(), true));
        Designation engMgr = designationService.createEntity(
                new DesignationRequest("Engineering Manager", "L6", eng.getId(), true));
        Designation seniorSwe = designationService.createEntity(
                new DesignationRequest("Senior Software Engineer", "L5", platform.getId(), true));
        Designation swe = designationService.createEntity(
                new DesignationRequest("Software Engineer", "L4", platform.getId(), true));
        Designation hrLead = designationService.createEntity(
                new DesignationRequest("HR Lead", "L5", hr.getId(), true));
        Designation finLead = designationService.createEntity(
                new DesignationRequest("Finance Controller", "L5", fin.getId(), true));

        Employee adminEmp = employeeService.createEntity(new CreateEmployeeRequest(
                "EMP-001", "Aarav", "Mehta", "admin@openorg.com", "+1-555-0101",
                exec.getId(), ceo.getId(), null,
                EmploymentType.FULL_TIME, LocalDate.of(2023, 1, 10),
                null, true, "Admin@123", Set.of(RoleName.ADMIN, RoleName.EMPLOYEE)));

        Employee hrEmp = employeeService.createEntity(new CreateEmployeeRequest(
                "EMP-002", "Priya", "Nair", "hr@openorg.com", "+1-555-0102",
                hr.getId(), hrLead.getId(), adminEmp.getId(),
                EmploymentType.FULL_TIME, LocalDate.of(2023, 3, 15),
                null, true, "Hr@123456", Set.of(RoleName.HR, RoleName.EMPLOYEE)));

        Employee mgrEmp = employeeService.createEntity(new CreateEmployeeRequest(
                "EMP-003", "Rohan", "Kulkarni", "manager@openorg.com", "+1-555-0103",
                eng.getId(), engMgr.getId(), adminEmp.getId(),
                EmploymentType.FULL_TIME, LocalDate.of(2023, 4, 1),
                null, true, "Manager@123", Set.of(RoleName.MANAGER, RoleName.EMPLOYEE)));

        employeeService.createEntity(new CreateEmployeeRequest(
                "EMP-004", "Neha", "Kapoor", "finance@openorg.com", "+1-555-0104",
                fin.getId(), finLead.getId(), adminEmp.getId(),
                EmploymentType.FULL_TIME, LocalDate.of(2023, 6, 1),
                null, true, "Finance@123", Set.of(RoleName.FINANCE, RoleName.EMPLOYEE)));

        employeeService.createEntity(new CreateEmployeeRequest(
                "EMP-005", "Alice", "Chen", "alice@openorg.com", "+1-555-0105",
                platform.getId(), seniorSwe.getId(), mgrEmp.getId(),
                EmploymentType.FULL_TIME, LocalDate.of(2024, 1, 15),
                null, true, "Employee@123", Set.of(RoleName.EMPLOYEE)));

        employeeService.createEntity(new CreateEmployeeRequest(
                "EMP-006", "Bob", "Martinez", "bob@openorg.com", "+1-555-0106",
                platform.getId(), swe.getId(), mgrEmp.getId(),
                EmploymentType.CONTRACTOR, LocalDate.of(2024, 5, 20),
                null, true, "Employee@123", Set.of(RoleName.EMPLOYEE)));

        log.info("DemoDataSeeder complete: seeded 5 departments, 6 designations, and 6 employees (HR: {}).",
                hrEmp.getEmployeeCode());
    }
}
