package com.openorg.hrms.shared.seed;

import com.openorg.hrms.department.dto.DepartmentRequest;
import com.openorg.hrms.department.dto.DesignationRequest;
import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.model.Designation;
import com.openorg.hrms.department.service.DepartmentService;
import com.openorg.hrms.department.service.DesignationService;
import com.openorg.hrms.employee.dto.CreateEmployeeRequest;
import com.openorg.hrms.employee.dto.LeaveDtos;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.EmploymentType;
import com.openorg.hrms.employee.repository.EmployeeRepository;
import com.openorg.hrms.employee.service.AttendanceService;
import com.openorg.hrms.employee.service.EmployeeService;
import com.openorg.hrms.employee.service.HolidayService;
import com.openorg.hrms.employee.service.LeaveService;
import com.openorg.hrms.payroll.dto.PayrollDtos.SalaryStructureRequest;
import com.openorg.hrms.payroll.service.PayrollService;
import com.openorg.hrms.project.dto.ProjectDtos.*;
import com.openorg.hrms.project.dto.TimesheetDtos.TimesheetEntryRequest;
import com.openorg.hrms.project.model.*;
import com.openorg.hrms.project.service.ClientService;
import com.openorg.hrms.project.service.ProjectService;
import com.openorg.hrms.project.service.TimesheetService;
import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.service.UserService;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Optional demo data seeder controlled by SEED_DEMO_DATA=true.
 * Idempotently seeds Phases 1-3 demo data.
 */
@Component
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true")
public class DemoDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final UserService userService;
    private final DepartmentService departmentService;
    private final DesignationService designationService;
    private final EmployeeService employeeService;
    private final EmployeeRepository employeeRepository;
    private final HolidayService holidayService;
    private final LeaveService leaveService;
    private final AttendanceService attendanceService;
    private final ClientService clientService;
    private final ProjectService projectService;
    private final TimesheetService timesheetService;
    private final PayrollService payrollService;

    public DemoDataSeeder(
            UserService userService,
            DepartmentService departmentService,
            DesignationService designationService,
            EmployeeService employeeService,
            EmployeeRepository employeeRepository,
            HolidayService holidayService,
            LeaveService leaveService,
            AttendanceService attendanceService,
            ClientService clientService,
            ProjectService projectService,
            TimesheetService timesheetService,
            PayrollService payrollService) {
        this.userService = userService;
        this.departmentService = departmentService;
        this.designationService = designationService;
        this.employeeService = employeeService;
        this.employeeRepository = employeeRepository;
        this.holidayService = holidayService;
        this.leaveService = leaveService;
        this.attendanceService = attendanceService;
        this.clientService = clientService;
        this.projectService = projectService;
        this.timesheetService = timesheetService;
        this.payrollService = payrollService;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedPhase1IfEmpty();
        seedPhase2IfEmpty();
        seedPhase3IfEmpty();
        seedPhase5IfEmpty();
    }

    private void seedPhase1IfEmpty() {
        if (userService.countUsers() > 0) {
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

        employeeService.createEntity(new CreateEmployeeRequest(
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
    }

    private void seedPhase2IfEmpty() {
        int currentYear = LocalDate.now(ZoneOffset.UTC).getYear();
        if (!holidayService.listAll(currentYear).isEmpty()) {
            return;
        }

        log.info("SEED_DEMO_DATA=true — seeding Phase 2 holidays, leave balances, sample leave & attendance...");

        holidayService.createIfAbsent(LocalDate.of(currentYear, 1, 1), "New Year's Day", false);
        holidayService.createIfAbsent(LocalDate.of(currentYear, 5, 1), "International Workers' Day", false);
        holidayService.createIfAbsent(LocalDate.of(currentYear, 8, 15), "Independence Day", false);
        holidayService.createIfAbsent(LocalDate.of(currentYear, 12, 25), "Christmas Day", false);

        List<Employee> employees = employeeRepository.findAll();
        LocalDate yesterday = LocalDate.now(ZoneOffset.UTC).minusDays(1);
        for (Employee emp : employees) {
            leaveService.ensureBalancesProvisioned(emp, currentYear);
            Instant checkIn = yesterday.atTime(9, 15).toInstant(ZoneOffset.UTC);
            Instant checkOut = yesterday.atTime(17, 45).toInstant(ZoneOffset.UTC);
            attendanceService.seedAttendanceIfAbsent(emp, yesterday, checkIn, checkOut);
        }

        employeeRepository.findByWorkEmailIgnoreCase("alice@openorg.com").ifPresent(alice ->
                leaveService.listLeaveTypes().stream()
                        .filter(lt -> "ANNUAL".equalsIgnoreCase(lt.code()))
                        .findFirst()
                        .ifPresent(annual -> {
                            LocalDate nextMonday = LocalDate.now(ZoneOffset.UTC)
                                    .plusDays(7)
                                    .with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
                            LocalDate nextTuesday = nextMonday.plusDays(1);
                            if (nextTuesday.getYear() == nextMonday.getYear()) {
                                leaveService.applyLeaveForEmployee(alice, new LeaveDtos.ApplyLeaveRequest(
                                        annual.id(), nextMonday, nextTuesday, "Family trip"));
                            }
                        }));
    }

    private void seedPhase3IfEmpty() {
        if (clientService.countClients() > 0) {
            return;
        }

        log.info("SEED_DEMO_DATA=true — seeding Phase 3 clients, projects, rate cards, and sample timesheets...");

        Client acme = clientService.createEntity(new ClientRequest(
                "ACME", "Acme Corp", "Sarah Jenkins", "billing@acme.example",
                "USD", "100 Market St, San Francisco, CA", true));
        Client globex = clientService.createEntity(new ClientRequest(
                "GLOBEX", "Globex Systems", "Lukas Weber", "ap@globex.example",
                "EUR", "Friedrichstrasse 42, Berlin", true));

        Project acmeCloud = projectService.createEntity(new ProjectRequest(
                acme.getId(), "ACME-CLOUD", "Acme Cloud Migration",
                ProjectType.TIME_AND_MATERIALS, new BigDecimal("120.00"),
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31), ProjectStatus.ACTIVE));
        Project globexPortal = projectService.createEntity(new ProjectRequest(
                globex.getId(), "GLOBEX-WEB", "Globex Customer Portal",
                ProjectType.TIME_AND_MATERIALS, new BigDecimal("110.00"),
                LocalDate.of(2026, 2, 1), LocalDate.of(2026, 12, 31), ProjectStatus.ACTIVE));
        Project internalRd = projectService.createEntity(new ProjectRequest(
                acme.getId(), "INT-PLAT", "Internal Platform R&D",
                ProjectType.NON_BILLABLE, BigDecimal.ZERO,
                LocalDate.of(2026, 1, 1), null, ProjectStatus.ACTIVE));

        Employee alice = employeeRepository.findByWorkEmailIgnoreCase("alice@openorg.com").orElse(null);
        Employee bob = employeeRepository.findByWorkEmailIgnoreCase("bob@openorg.com").orElse(null);
        Employee rohan = employeeRepository.findByWorkEmailIgnoreCase("manager@openorg.com").orElse(null);

        LocalDate weekStart = LocalDate.now(ZoneOffset.UTC).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        if (alice != null) {
            // Alice has an employee-specific override rate ($140/hr vs project default $120/hr)
            projectService.assignEmployee(acmeCloud.getId(), new AllocationRequest(
                    alice.getId(), "Senior Backend Engineer", new BigDecimal("140.00"), 80,
                    LocalDate.of(2026, 1, 1), null, true));
            projectService.assignEmployee(internalRd.getId(), new AllocationRequest(
                    alice.getId(), "Platform Contributor", null, 20,
                    LocalDate.of(2026, 1, 1), null, true));

            timesheetService.createEntryForEmployee(alice, new TimesheetEntryRequest(
                    acmeCloud.getId(), weekStart, "API gateway migration & load testing",
                    new BigDecimal("6.50"), true), true, TimesheetStatus.APPROVED);
            timesheetService.createEntryForEmployee(alice, new TimesheetEntryRequest(
                    internalRd.getId(), weekStart, "Internal CI pipeline optimization",
                    new BigDecimal("1.50"), false), true, TimesheetStatus.APPROVED);
            timesheetService.createEntryForEmployee(alice, new TimesheetEntryRequest(
                    acmeCloud.getId(), weekStart.plusDays(1), "Database sharding benchmark",
                    new BigDecimal("8.00"), true), true, TimesheetStatus.SUBMITTED);
        }

        if (bob != null) {
            // Bob uses project default rate ($120/hr on ACME-CLOUD)
            projectService.assignEmployee(acmeCloud.getId(), new AllocationRequest(
                    bob.getId(), "Software Engineer", null, 50,
                    LocalDate.of(2026, 1, 1), null, true));
            projectService.assignEmployee(globexPortal.getId(), new AllocationRequest(
                    bob.getId(), "Frontend Engineer", new BigDecimal("115.00"), 50,
                    LocalDate.of(2026, 2, 1), null, true));

            timesheetService.createEntryForEmployee(bob, new TimesheetEntryRequest(
                    acmeCloud.getId(), weekStart, "Terraform modules for staging cluster",
                    new BigDecimal("4.00"), true), true, TimesheetStatus.APPROVED);
            timesheetService.createEntryForEmployee(bob, new TimesheetEntryRequest(
                    globexPortal.getId(), weekStart.plusDays(1), "Portal dashboard charts implementation",
                    new BigDecimal("7.00"), true), true, TimesheetStatus.SUBMITTED);
        }

        if (rohan != null) {
            projectService.assignEmployee(acmeCloud.getId(), new AllocationRequest(
                    rohan.getId(), "Engagement Lead", new BigDecimal("160.00"), 40,
                    LocalDate.of(2026, 1, 1), null, true));
        }
    }

    private void seedPhase5IfEmpty() {
        if (payrollService.countStructures() > 0) {
            return;
        }
        log.info("SEED_DEMO_DATA=true — seeding Phase 5 v2 payroll salary structures...");
        LocalDate effective = LocalDate.of(2026, 1, 1);
        for (Employee emp : employeeRepository.findAll()) {
            BigDecimal base = switch (emp.getEmployeeCode()) {
                case "EMP-001" -> new BigDecimal("12000.00");
                case "EMP-003" -> new BigDecimal("9500.00");
                case "EMP-002", "EMP-004" -> new BigDecimal("8000.00");
                case "EMP-005" -> new BigDecimal("8500.00");
                default -> new BigDecimal("7000.00");
            };
            payrollService.upsertStructure(emp.getId(), new SalaryStructureRequest(
                    "USD", base, new BigDecimal("1000.00"), new BigDecimal("300.00"),
                    BigDecimal.ZERO, new BigDecimal("18.00"), new BigDecimal("150.00"),
                    effective, true));
        }
    }
}
