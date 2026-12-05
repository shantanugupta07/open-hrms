# Administrator (`ADMIN`) User Manual

**Demo Account:** `admin@openorg.com` / `Admin@123`  
**Role Scope:** Full unrestricted access across Identity, Organization, People Operations, Projects, Billing, Payroll, and Executive Profitability Analytics.

---

## 1. Executive Dashboard (`/`)

The Admin Dashboard combines personal productivity with organization-wide oversight:
- **Daily Briefing Header:** Date, time-aware greeting, active roles, and quick links to **Request Leave** and **Log Time**.
- **Shift Studio & Live Workday Capsule:** Start/end your shift directly from the dark Forest Pine focal card or the persistent top-bar capsule.
- **Awaiting Your Review:** Inline approval queue for pending team leave requests and submitted timesheets—approve or reject in one click.
- **Organization Headcount & Billing Utilization:** Live bar charts comparing headcount by department and YTD invoiced vs. collected vs. outstanding revenue.

![Admin Dashboard](screenshots/admin-dashboard.png)

---

## 2. Users, Roles & Security (`/users`) *(Admin-Exclusive Controls)*

Only `ADMIN` users can manage system-wide security and RBAC assignments:
- **Create User Accounts:** Provision new logins with initial role assignments (`ADMIN`, `HR`, `MANAGER`, `FINANCE`, `EMPLOYEE`).
- **Update Roles:** Grant or revoke roles on any user account at any time.
- **Activate / Deactivate Users:** Immediately revoke login access for offboarded staff without deleting historical audit records.
- **Admin Password Reset:** Force-reset any user's password; this automatically revokes all active refresh tokens for that user so they must re-authenticate.

![Users and Roles Management](screenshots/admin-users.png)

---

## 3. Employee Directory, Profiles & Org Hierarchy (`/employees`, `/org-tree`)

- **Employee Directory (`/employees`):** Search, filter by department or employment status, export CSV, and onboard new employees (automatically provisioning their user login and annual leave balances).
- **Employee Profile (`/employees/:id`):** View complete employment details, assign reporting managers (with automatic cycle detection), and record **Promotions, Demotions, or Transfers**. Updating base salary in a job change automatically syncs the employee's Payroll salary structure via `EmployeeSalaryRevisionEvent`.
- **Org Hierarchy (`/org-tree`):** Interactive visual reporting tree from the CEO down through every department and individual contributor.

![Employee Directory](screenshots/admin-employees.png)

![Organization Hierarchy](screenshots/admin-org-tree.png)

---

## 4. Finance & Profitability Studio (`/analytics`)

Admins share full access with Finance to the **Real-Time Project & Client Profitability (Margin Engine)**:
- **Profitability & Margins Tab:** Unites Payroll salary structures (`grossMonthly ÷ 160h`) with billable/internal timesheet hours and rate cards to display **Blended Gross Margin %**, **Accrued Revenue**, **Payroll Delivery Cost**, and **Gross Profit** per project and per client.
- **Health Badges:** Automatically classifies projects as `Healthy` (≥ 40%), `Watch` (20–39.9%), `At Risk` (< 20%), or `Internal` (non-billable).
- **Period Presets & CSV Export:** Switch between `This Month`, `30d`, `YTD`, or custom date ranges and download CSV reports.

![Admin Profitability Studio](screenshots/admin-profitability.png)

---

## 5. Additional Admin Capabilities

- **Departments & Designations (`/departments`):** Manage department trees, cost centers, and job designations/levels.
- **Clients, Projects & Invoices (`/projects`, `/invoices`):** Full access to client directories, billing rate cards, invoice generation, and payment recording.
- **Payroll & Payslips (`/payroll`):** Configure salary structures, run concurrent monthly batch payroll, and mark payslips as `PAID`.
- **OpenAPI / Swagger Docs:** Accessible directly from the bottom of the left sidebar (`API Reference`) for inspecting or testing REST endpoints.
