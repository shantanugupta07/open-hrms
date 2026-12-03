# Implementation Plan — OpenOrg HRMS

This document defines the phased engineering plan, database migration strategy, Java concurrency/Streams architecture, and self-hosted packaging targets for **OpenOrg HRMS**.

---

## 1. Architectural Principles & Constraints

1. **Modular Monolith First:**
   * All core domains (`user`, `department`, `employee`, `project`, `billing`, `payroll`) live in a single deployable Spring Boot application.
   * Modules communicate through well-defined Java service interfaces or internal Spring application events—never by directly coupling repositories across unrelated domains.
2. **Resource Budget (< 1 GB Total RAM):**
   * **3 containers max:** `db` (PostgreSQL Alpine), `api` (Spring Boot JRE Alpine), and `web` (Nginx Alpine serving React static assets).
   * **JVM Memory Tuning:** Run `api` with `-XX:MaxRAMPercentage=65.0` inside a `512m`–`640m` container limit, paired with a bounded HikariCP pool (`maximum-pool-size=8`).
   * **Bounded Concurrency:** Every thread pool must enforce explicit core/max sizes and queue capacities.
3. **Database-First Integrity:**
   * All schema changes are strictly versioned via **Flyway** (`V1__...`, `V2__...`). `spring.jpa.hibernate.ddl-auto` must remain `validate` in all environments.

---

## 2. Phased Implementation Roadmap

### Phase 0: Repository Skeleton, Tooling & Docker Foundation
**Goal:** A bootable 3-container stack with healthchecks, Flyway baseline, OpenAPI docs, and CI checks.

* **Deliverables:**
  * Initialize Maven/Gradle Spring Boot 3 project (Java 21+) and React + Vite + TypeScript frontend.
  * Configure standardized API error responses (`ProblemDetail` / uniform error envelope), validation, and Swagger UI.
  * Create `docker-compose.yml`, multi-stage Dockerfiles, `.env.example`, and healthcheck endpoints.
  * Implement optional `DemoDataSeeder` controlled by `SEED_DEMO_DATA=true`.
* **Flyway Migration:**
  * `V1__baseline_extensions_and_audit_columns.sql` (UUID helpers, shared audit metadata conventions).

---

### Phase 1: Identity, RBAC, Departments & Employee Core
**Goal:** Admins can configure departments, create user accounts, onboard employees, and build the reporting manager hierarchy.

* **Backend Modules (`user`, `department`, `employee`):**
  * **Auth & RBAC:** Login, refresh token rotation, BCrypt password hashing, and role guards (`ADMIN`, `HR`, `MANAGER`, `FINANCE`, `EMPLOYEE`).
  * **Departments:** CRUD for departments and designations with parent-department support.
  * **Employees:** Employee records linked to `User` accounts, employment type, join date, and `reporting_manager_id`.
  * **Hierarchy Validation:** Prevent circular reporting chains (`A -> B -> A`) on manager assignment and build recursive/in-memory org-tree queries using Java Streams.
* **Frontend Views:**
  * Login screen, dashboard shell, Department Manager, Employee Directory, Employee Profile, and Org Hierarchy view.
* **Flyway Migrations:**
  * `V2__create_users_and_roles.sql`
  * `V3__create_departments_and_employees.sql`

---

### Phase 2: Leave & Attendance Management
**Goal:** Employees can check in/out and apply for leave; managers can review and approve/reject team requests.

* **Backend Module (`employee`):**
  * **Leave Policies & Balances:** Leave types (Annual, Sick, Casual, Unpaid), yearly allocations, and balance ledger tracking (`allocated`, `used`, `pending`).
  * **Leave Requests:** Date-range validation (excluding weekends/holidays), overlap checks, and transactional balance deduction upon manager approval.
  * **Attendance Logs:** Daily check-in/check-out timestamps, work-duration calculation, and admin/manager regularization.
* **Frontend Views:**
  * My Attendance & Leave dashboard, Apply Leave modal, and Manager Team Approval queue.
* **Flyway Migrations:**
  * `V4__create_holidays_and_leave_tables.sql`
  * `V5__create_attendance_logs.sql`

---

### Phase 3: Clients, Projects, Rate Cards & Timesheets
**Goal:** Track client engagements, assign employees with billing rates, and run weekly timesheet submission and approval workflows.

* **Backend Module (`project`):**
  * **Clients & Projects:** Client contacts, billing currency, project types (`TIME_AND_MATERIALS`, `FIXED_PRICE`, `NON_BILLABLE`), and active date windows.
  * **Allocations & Rate Cards:** Assign employees to projects with hourly billing rates (supporting project-level default rate vs. employee-specific override rate).
  * **Timesheets:** Daily/weekly entries (`date`, `project_id`, `task_summary`, `hours`, `billable`), state transitions (`DRAFT -> SUBMITTED -> APPROVED / REJECTED`), and manager review comments.
* **Frontend Views:**
  * Clients & Projects list, Project Team & Rate assignment tab, Weekly Timesheet Grid, and Manager Timesheet Approval inbox.
* **Flyway Migrations:**
  * `V6__create_clients_and_projects.sql`
  * `V7__create_project_allocations_and_timesheets.sql`

---

### Phase 4: Billing, Invoicing & Utilization Analytics
**Goal:** Finance/Admins can convert approved billable timesheets into client invoices and track payments and utilization.

* **Backend Module (`billing`):**
  * **Timesheet-to-Invoice Engine:** Query unbilled `APPROVED` billable timesheets for a client/project/date range, group line items, compute totals and tax, and mark included timesheets as `INVOICED` inside a single database transaction (preventing double-billing).
  * **Invoice Lifecycle:** Sequential invoice numbers (`INV-2026-0001`), status transitions (`DRAFT`, `SENT`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`), payment recording, and PDF/HTML invoice generation.
  * **Analytics:** Billable vs. non-billable hours, employee utilization %, and unpaid invoice aging.
* **Frontend Views:**
  * Invoice Generator wizard, Invoice List & Detail/Print view, Payment logger, and Executive/Finance Dashboard.
* **Flyway Migrations:**
  * `V8__create_invoices_and_payments.sql`

---

### Phase 5: Hardening, Testing & v2 Payroll Extension
**Goal:** Production-grade test coverage, backup automation, and modular payroll foundations.

* **Testing & Quality:**
  * Unit tests for leave balance math, cycle detection, rate-card precedence, and invoice aggregation.
  * Integration tests using **Testcontainers (PostgreSQL)** verifying Flyway migrations and end-to-end API flows.
* **Operational Scripts:**
  * `scripts/backup.sh` (`pg_dump` compressed archive) and `scripts/restore.sh`.
* **v2 Extension (`payroll`):**
  * `V9__create_salary_structures_and_payslips.sql` — Salary templates and monthly batch payslip generation.

---

## 3. Showcasing Java Streams & Multithreading

To keep the codebase idiomatic and high-value for engineering reviewers, Java Streams and concurrency are applied directly to core business workflows:

### Java Streams Use Cases
1. **Billing Aggregation & Rate Resolution (`billing`):**
   * Stream approved timesheet entries, group by `(projectId, employeeId)` via `Collectors.groupingBy`, resolve applicable hourly rates (`employeeOverrideRate` -> `projectDefaultRate`), and map into immutable `InvoiceLineItem` DTOs.
2. **Utilization & Department Rollups (`project` / `department`):**
   * Partition time logs via `Collectors.partitioningBy(TimesheetEntry::isBillable)` to compute department-level billable ratios and employee utilization percentages in a single pass.
3. **In-Memory Org Tree Assembly (`department` / `employee`):**
   * Index flat employee records by `reportingManagerId` using `groupingBy` to construct multi-level org charts in $O(n)$ time without $N+1$ database queries.

### Multithreading & Concurrency Use Cases
1. **Bounded Executor Configuration (`shared/config/AsyncConfig.java`):**
   * Configure dedicated `ThreadPoolTaskExecutor` beans (e.g., `batchExecutor` with `corePoolSize=2`, `maxPoolSize=4`, `queueCapacity=50`, `CallerRunsPolicy`) to stay safely within the ~1 GB container RAM ceiling.
2. **Concurrent Batch Invoice / Payslip Generation (`billing` / `payroll`):**
   * When generating monthly invoices across multiple clients (or payslips across all active employees), partition work into independent per-client/per-employee tasks submitted via `CompletableFuture.supplyAsync(..., batchExecutor)`.
   * Each task runs in its own isolated Spring transaction (`REQUIRES_NEW`) and returns a structured `BatchItemResult` (success/failure + error reason) so one failed record never aborts the entire batch.
3. **Async Notifications & Report Exports (`shared`):**
   * Dispatch leave/timesheet status emails and generate large CSV/PDF exports asynchronously off the HTTP request thread, returning a downloadable artifact or status endpoint immediately.
4. **Scheduled Background Jobs (`@Scheduled`):**
   * Periodic tasks for marking overdue invoices and sending weekly timesheet reminders, guarded against overlapping execution.

---

## 4. Definition of Done (Per Feature)
* Flyway migration added and verified cleanly against an empty PostgreSQL database.
* Role/permission rules enforced at the service/controller boundary.
* Unit + integration tests written for core business logic and edge cases.
* OpenAPI annotations and `/docs` updated if endpoints or configs changed.
* Verified inside `docker compose up` within the 3-container / < 1 GB RAM target.