# OpenOrg HRMS — SaaS Evolution & No-Code Customization Roadmap

This document captures the product brainstorming and architectural strategy for evolving **OpenOrg HRMS** from a self-hosted modular monolith into a highly customizable, competitive **multi-tenant SaaS platform** (comparable to Zoho People, Odoo, Keka, and BambooHR).

---

## Part 1: No-Code / Metadata-Driven Customization Engine *(Priority Focus)*

Allowing clients to tailor the platform from an **Admin Studio UI**—without backend code changes or custom deployments—unlocks a much broader market across industries, company sizes, and geographies.

### Architectural Principle: "Structured Core + Metadata Layer"
Rather than converting the database into a slow, untyped EAV (Entity-Attribute-Value) schema:
* **Keep core relational tables strongly typed** (`employees`, `leave_requests`, `timesheet_entries`, `invoices`, `payslips`) so joins, Flyway migrations, and financial calculations remain fast and reliable.
* **Layer a Metadata & Customization Engine on top** using **PostgreSQL `JSONB` (with GIN indexes)** and declarative rule tables.

---

### The 6 Customization Layers (Ordered by Market ROI)

#### 1. Custom Fields & Dynamic Forms
* **Admin Studio UI:** Select any core entity (`EMPLOYEE`, `CLIENT`, `PROJECT`, `LEAVE_REQUEST`) and define custom fields without deployments:
  * **Field Types:** `TEXT`, `NUMBER`, `DATE`, `BOOLEAN`, `SELECT`, `MULTI_SELECT`, `EMAIL`, `URL`
  * **Constraints & Display:** `required`, `defaultValue`, `options[]`, `regex`, `section`, `displayOrder`, `visibleToRoles`
* **Backend:** Add `custom_fields JSONB NOT NULL DEFAULT '{}'` to extensible tables and validate incoming payloads dynamically via a shared `CustomFieldValidationService`.
* **Frontend:** Reusable `<DynamicFieldsForm />` and `<DynamicFieldsView />` components automatically render custom fields on forms, profile pages, and directory tables.

#### 2. Workspace Settings, Module Toggles, Terminology & Branding
* **Module Toggles:** Enable/disable entire modules per workspace (e.g., hide `Billing & Invoices` for product companies, or hide `Payroll` when using an external provider).
* **Custom Terminology:** Rename navigation and labels globally (e.g., `"Employees"` → `"Associates"`, `"Departments"` → `"Squads"`, `"Clients"` → `"Accounts"`).
* **White-Label Branding & Locale:** Company logo, primary brand color, default currency, timezone, work-week days (e.g., Sun–Thu vs. Mon–Fri), and custom invoice/payslip headers & tax labels (`GST`, `VAT`, `EIN`).

#### 3. Dynamic RBAC (Custom Roles & Granular Permissions)
* Evolve from fixed roles (`ADMIN`, `HR`, `MANAGER`, `FINANCE`, `EMPLOYEE`) to a `permissions` + `role_permissions` matrix (e.g., `employee.read`, `employee.write`, `leave.approve`, `invoice.generate`, `payroll.run`).
* Admins can create custom roles (e.g., *"Regional HR"*, *"Project Coordinator"*, *"Auditor"*) using permission checkboxes without touching backend security annotations.

#### 4. Configurable Approval Workflows *(No-Code Rule Engine)*
* Declarative multi-step approval rules for Leave Requests, Timesheets, and future Expense claims:
  * *Example:* `IF leave.type == 'SICK' AND days <= 1 → AUTO_APPROVE`
  * *Example:* `IF leave.days > 5 → [REPORTING_MANAGER → ROLE:HR]`
* Backed by `workflow_rules` + `approval_steps` tables evaluated by a generic `ApprovalEngineService`.

#### 5. Configurable Payroll Components & Leave Policies
* **Dynamic Salary Components:** Replace fixed allowance/deduction columns with configurable earnings & deduction formulas (`FIXED` amount or `% of Base/Gross`, e.g., `HRA = 40% of Base`, `PF = 12% of Base`).
* **Custom Leave Types & Policies:** Allow HR to create/edit leave types (Maternity, Comp-Off, Study Leave), accrual schedules, and carry-forward caps directly from the UI.

#### 6. No-Code Automations, Saved Views & Custom Objects *(Odoo Studio / Zoho Creator Tier)*
* **Saved Views & CSV Export:** Custom table filters and column visibility (including `JSONB` custom fields) saved per user/team.
* **Trigger → Action Automations & Webhooks:** `ON employee.onboarded`, `ON timesheet.approved`, `ON invoice.paid` → fire HMAC-signed webhooks or email/Slack notifications.
* **Custom Objects (Advanced):** Allow admins to create brand-new mini-modules (e.g., *"Certifications"*, *"Visa Tracking"*, *"Assets"*) backed by generic `custom_objects` + `custom_records (JSONB)` tables.

### Recommended Next Milestone (Phase 6)
1. **Custom Fields & Dynamic Forms Engine** (`JSONB` + dynamic validation + `<DynamicFieldsForm />` on Employees, Clients, Projects)
2. **Workspace Settings, Module Toggles, Branding & Custom Terminology**
3. **Custom Roles & Granular Permission Builder**

---

## Part 2: SaaS Product Evolution & Competitive Differentiators *(On Hold / Future Phases)*

### 1. Multi-Tenant SaaS Core
* **Tenant Isolation:** `organizations` table + `organization_id` across domain tables, enforced via **PostgreSQL Row-Level Security (RLS)** or Hibernate tenant filters.
* **Self-Serve Signup & Invites:** Public workspace registration, setup wizard, and expiring email invite links.
* **Subscriptions & Plans:** Free / Growth / Enterprise tiers with seat limits, feature flags, and Stripe/Razorpay billing webhooks.
* **Enterprise Security:** Google/Microsoft SSO (OIDC/SAML), 2FA/TOTP, and an immutable **Audit Log** (actor, entity, before/after diff, IP, timestamp).

### 2. Unfair Differentiators (Unifying People + Time + Billing + Payroll)
* **Real-Time Project & Client Profitability Engine:** Combine payroll cost rates + timesheet hours + billing rate cards + collected invoices to display live **Gross Margin % per Project, Client, and Department**.
* **Leave & Attendance → Payroll Sync:** Automatically compute **Loss of Pay (LOP)** for approved unpaid leave, overtime payouts, and pro-rated mid-month joiner/leaver salaries.
* **Pass-Through Billable Expenses:** Receipt uploads tagged to projects that flow onto client invoices and reimburse employees in payroll.

### 3. Additional HRMS Modules
* **Team Leave & Holiday Calendar:** Visual month/week calendar for managers.
* **Onboarding / Offboarding Checklists & Document Vault:** Reusable task templates, offer letter templates, and S3/MinIO document storage.
* **Asset & License Tracking:** Hardware/software assignments linked to offboarding checklists.
* **Performance, OKRs & 1:1s:** Quarterly goals, review cycles, and compensation revision timelines.
* **Lightweight ATS (Hiring Pipeline):** Job postings, Kanban candidate stages, interview scorecards, and 1-click *Hire → Onboard Employee*.

### 4. SaaS-Grade UX & Production Scale
* **Visual Analytics & Reporting:** Interactive charts (revenue vs. payroll burn, utilization trends, headcount growth), true server-side PDF generation, and bulk CSV import/export.
* **UX Polish:** `Cmd/Ctrl + K` command palette, dark mode, spreadsheet-style inline weekly timesheet grid, in-app notification center, and an optional **AI Copilot** for natural-language HR/Finance queries.
* **Scale & Reliability:** Transactional Outbox for async emails/webhooks, per-tenant API rate limiting, OpenTelemetry/Prometheus observability, and encrypted off-site backups.
