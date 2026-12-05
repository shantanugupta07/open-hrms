# Delivery / Engineering Manager (`MANAGER`) User Manual

**Demo Account:** `manager@openorg.com` / `Manager@123`  
**Role Scope:** Team leave & timesheet approvals, client/project delivery, employee allocations & rate cards, and team billable utilization analytics.

---

## 1. Manager Dashboard (`/`)

Your daily command center for team delivery:
- **Awaiting Your Review:** Approve or reject pending **Leave Requests** and **Submitted Timesheets** directly from the dashboard.
- **Personal Shift & Weekly Hours:** Track your own attendance, leave balances, and weekly timesheet progress.
- **Active Projects & Holidays:** Quick visibility into your project engagements and upcoming company holidays.

![Manager Dashboard](screenshots/manager-dashboard.png)

---

## 2. Timesheet Approvals (`/timesheet-approvals`)

Ensure accurate billable hours before Finance generates client invoices:
- Review all team `SUBMITTED` timesheet entries showing employee, project, date, task summary, hours, and billable flag.
- **Approve** entries to lock them for invoicing, or **Reject** with feedback so the employee can revise and resubmit.
- Once an approved entry is linked to a generated invoice, it is automatically locked as `INVOICED` to prevent double-billing.

![Timesheet Approvals](screenshots/manager-timesheet-approvals.png)

---

## 3. Leave Approvals (`/approvals`)

- Review time-off requests from your team, check date overlap and reasons, and approve or decline with a comment.
- Regularize team attendance records when team members forget to clock in or out.

---

## 4. Clients, Projects & Allocations (`/projects`)

Manage client engagements and team staffing:
- **Client Directory:** Add and maintain clients with contact details, billing currency (`USD`, `EUR`, etc.), and billing addresses.
- **Projects:** Create projects under any client with billing model (`TIME_AND_MATERIALS`, `FIXED_PRICE`, `RETAINER`, `NON_BILLABLE`), default hourly rate, and active dates.
- **Team Allocations & Rate Cards:** Assign employees to projects with their project role, allocation percentage (e.g., `80%`), and optional **employee-specific override hourly rate** (takes precedence over the project default rate during invoicing).

![Clients and Projects](screenshots/manager-projects.png)

---

## 5. Utilization & Invoice Visibility (`/analytics`, `/invoices`)

- **Utilization Analytics (`/analytics`):** Monitor **Org Billable Utilization %**, per-employee billable vs. internal hours, department utilization rollups, and unpaid invoice aging buckets.
- **Read-Only Invoice Visibility (`/invoices`):** View client invoices and line items to verify delivery billing status.

![Manager Utilization Analytics](screenshots/manager-analytics.png)

---

## 6. Role Boundaries (Salary & Financial Privacy)

- **No Salary or Profitability Margin Access:** Managers cannot view Payroll salary structures, run payroll, or access the **Profitability & Margins** tab (which uses employee salaries to compute delivery cost).
- **No Invoice Issuance or Payment Recording:** Creating invoices, marking them sent, and recording client payments are restricted to `ADMIN` and `FINANCE`.
- **Read-Only Directory:** Managers can browse `/employees`, `/departments`, and `/org-tree`, but cannot create/edit employees or record promotions.
