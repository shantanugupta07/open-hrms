# Finance & Billing Controller (`FINANCE`) User Manual

**Demo Account:** `finance@openorg.com` / `Finance@123`  
**Role Scope:** Real-time project & client profitability analytics, client invoicing, payment tracking, overdue aging, and monthly batch payroll execution.

---

## 1. Finance Dashboard (`/`)

Your operational pulse on revenue and cashflow:
- **Billing & Utilization (YTD):** Progress ring showing organization billable utilization alongside a bar chart comparing **Invoiced**, **Collected**, and **Outstanding** amounts.
- **Shift Studio & Personal Workspace:** Manage your own attendance, leave balances, timesheets, and payslips.

![Finance Dashboard](screenshots/finance-dashboard.png)

---

## 2. Finance & Profitability Studio (`/analytics`) *(Flagship Finance Feature)*

OpenOrg's **Margin Engine** unites Payroll salary structures, Timesheet hours, Rate Cards, and Invoices in real time:
- **KPI Strip:**
  - **Blended Gross Margin % & Gross Profit** (signature Forest Pine hero card)
  - **Accrued Billable Revenue** (live revenue from billable hours, even before invoicing)
  - **Payroll Delivery Cost** (active monthly gross salary ÷ `160h/mo` applied to all project hours, including internal rework)
  - **Invoiced vs. Unbilled WIP**
- **Revenue vs. Delivery Cost Chart:** Visual side-by-side comparison per project to spot scope creep or underpriced retainers immediately.
- **Client Rollup Cards & Project Ledger:** Detailed breakdown with effective hourly rates, margin progress bars, health badges (`Healthy`, `Watch`, `At Risk`, `Internal`), and 1-click **Export CSV**.
- **Utilization & Invoice Aging Tab:** Switch tabs to monitor employee/department utilization and `Current`, `1–30`, `31–60`, and `60+ Days Overdue` receivables.

![Finance Profitability Studio](screenshots/finance-profitability.png)

---

## 3. Billing & Invoices (`/invoices`, `/invoices/:id`)

Convert approved billable hours into auditable client invoices:
- **Generate Single Invoice:** Pick a client (and optionally a specific project), period start/end, tax rate %, and due days. OpenOrg aggregates all unbilled `APPROVED` billable timesheets, applies rate precedence (`Employee Override Rate → Project Default Rate`), assigns a sequential invoice number (`INV-YYYY-XXXX`), and atomically marks those entries `INVOICED`.
- **Batch Invoice Generation:** Generate invoices for all clients with unbilled approved hours in a single click using isolated per-client transactions.
- **Invoice Lifecycle & Payments (`/invoices/:id`):**
  - Transition invoices from `DRAFT` → `SENT`.
  - Record partial or full payments (`BANK_TRANSFER`, `WIRE`, `CARD`, etc.) with reference numbers; status updates automatically to `PARTIALLY_PAID` or `PAID`.
  - Print or download clean HTML/PDF client invoices.
  - Overdue invoices are automatically flagged by the background `OverdueInvoiceScheduler`.

![Billing and Invoices](screenshots/finance-invoices.png)

---

## 4. Payroll & Payslips (`/payroll`)

Execute monthly payroll end-to-end:
- **Salary Structures:** View and update active compensation structures (base salary, allowances, tax deduction %, other deductions).
- **Run Monthly Payroll Batch:** Select a year and month to generate payslips concurrently for all active employees with configured salary structures. The batch runner is **idempotent**—re-running skips employees who already have a payslip for that period.
- **Disbursement Tracking:** Mark generated payslips as `PAID` once funds are disbursed and print/export HTML payslips.

---

## 5. Clients, Projects & Read-Only Org Views

- **Clients & Projects (`/projects`):** Manage client billing metadata, project hourly rates, and employee override rates.
- **Timesheet Review (`/timesheet-approvals`):** View submitted team timesheets for pre-billing verification. *(Approving/rejecting timesheets is owned by `MANAGER` and `ADMIN`.)*
- **Directory & Org Tree (`/employees`, `/departments`, `/org-tree`):** Read-only access for cost-center and headcount verification.
