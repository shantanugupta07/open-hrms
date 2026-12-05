# HR & People Operations (`HR`) User Manual

**Demo Account:** `hr@openorg.com` / `Hr@123456`  
**Role Scope:** Organization structure, employee lifecycle, promotions/transfers, leave & holiday policies, attendance regularization, and salary structure configuration.

---

## 1. HR Dashboard (`/`)

The HR Dashboard surfaces daily people-ops priorities:
- **Awaiting Your Review:** Pending employee leave requests ready for 1-click approval or rejection.
- **Headcount by Department:** Live visual breakdown of active staff across departments.
- **Personal Productivity:** Shift Studio clock-in/out, leave balances, weekly timesheet pulse, and upcoming holidays.

![HR Dashboard](screenshots/hr-dashboard.png)

---

## 2. Departments & Designations (`/departments`)

Structure the company's organizational backbone:
- **Departments:** Create and edit departments with unique codes (e.g., `ENG`, `PLAT`, `HR`), cost centers (`CC-200`), and parent-department hierarchies.
- **Designations:** Define job titles, career levels (`L4`, `L5`, `L6`, `L7`), and associate each designation with a department.

![Departments and Designations](screenshots/hr-departments.png)

---

## 3. Employee Lifecycle & Promotions (`/employees`, `/employees/:id`, `/org-tree`)

- **Onboard Employees:** Add new employees with employment type (`FULL_TIME`, `CONTRACTOR`, `INTERN`), joining date, department, designation, and reporting manager. Optionally create their login credentials in the same step.
- **Reporting Manager Updates:** Reassign reporting managers with built-in cycle detection (prevents circular reporting chains).
- **Promotions, Demotions & Transfers:** Record immutable career transitions on any employee's profile (`/employees/:id`). Providing a `newBaseSalary` automatically updates the employee's Payroll salary structure while preserving the prior salary in the history ledger.
- **Org Hierarchy (`/org-tree`):** Inspect the live company-wide reporting tree.

---

## 4. Leave Approvals, Holidays & Attendance (`/approvals`, `/attendance-leave`)

- **Leave Approvals (`/approvals`):** Review all pending team leave requests, inspect leave types and date spans, and approve or reject with optional review comments. Approving automatically transitions days from `pending` to `used` with optimistic locking.
- **Company Holidays:** Add or maintain the organization's official holiday calendar (mandatory and optional holidays).
- **Team Attendance Regularization:** View team check-in/out logs and regularize missed punches when needed.

![Leave Approvals](screenshots/hr-leave-approvals.png)

---

## 5. Salary Structures & Payroll Visibility (`/payroll`)

- **Configure Salary Structures:** Set up and update each employee's currency, base salary, housing/transport/other allowances, tax deduction percentage, and effective date.
- **View Payslips:** Review generated payslips across the organization. *(Note: Executing monthly batch payroll runs and marking payslips as `PAID` are reserved for `ADMIN` and `FINANCE` roles for financial segregation of duties.)*

![HR Payroll and Salary Structures](screenshots/hr-payroll.png)

---

## 6. Role Boundaries (What HR Cannot Access)

To maintain financial and security separation:
- **No Billing/Invoicing or Profitability Margins:** Client invoicing and project gross margin analytics are restricted to `ADMIN` and `FINANCE`.
- **No Role Assignment or Password Resets:** While HR can view and create user accounts (`/users`), modifying RBAC roles, deactivating users, or resetting passwords is restricted to `ADMIN`.
