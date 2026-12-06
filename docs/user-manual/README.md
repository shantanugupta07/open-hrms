# OpenOrg HRMS — User Manual & Role Reference

Welcome to the official **OpenOrg HRMS** User Manual. OpenOrg is a self-hosted **People, Time, Billing, and Payroll** platform designed for agencies, consulting teams, and growing organizations.

![OpenOrg Warm Atelier Login](screenshots/login.png)

---

## Role Guides

Choose the manual that matches your assigned role in OpenOrg:
auth/login
| Role | Guide | Primary Responsibilities |
| :--- | :--- | :--- |
| **ADMIN** | [Administrator Guide](admin-guide.md) | Full system access, user & role provisioning, password resets, org setup, billing, payroll, and profitability analytics. |
| **HR** | [HR & People Ops Guide](hr-guide.md) | Employee directory, onboarding, departments & designations, promotions/transfers, holidays, leave approvals, and salary structures. |
| **MANAGER** | [Manager Guide](manager-guide.md) | Team leave & timesheet approvals, clients & projects, team allocations, rate cards, and utilization tracking. |
| **FINANCE** | [Finance & Billing Guide](finance-guide.md) | Project & client profitability margins, invoice generation, payment tracking, overdue aging, and monthly payroll disbursement. |
| **EMPLOYEE** | [Employee Self-Service Guide](employee-guide.md) | Daily shift clock-in/out, leave requests, weekly timesheets, assigned projects, payslips, and profile/security settings. |

---

## Complete Feature & Permission Matrix

This matrix reflects the exact Role-Based Access Control (RBAC) enforced across both the frontend routes and backend APIs:

| Module / Capability | ADMIN | HR | MANAGER | FINANCE | EMPLOYEE |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Personal Dashboard & Live Workday Capsule** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Self Attendance (Clock In / Out) & Leave Requests** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **My Timesheets (Weekly Grid & Submit)** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **My Projects (Rate-Free Allocation View)** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **My Payslips (View & Print HTML)** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Profile, Avatar Upload & Change Password** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Team Leave Approvals & Attendance Regularization** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Company Holidays Management** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Timesheet Approvals (Approve / Reject)** | ✅ | ❌ | ✅ | View Only | ❌ |
| **Clients, Projects & Team Allocations (Create/Edit)** | ✅ | View Only | ✅ | ✅ | ❌ |
| **Billing & Invoices (Generate, Send, Record Payments)** | ✅ | ❌ | View Only | ✅ | ❌ |
| **Utilization & Invoice Aging Analytics** | ✅ | ❌ | ✅ | ✅ | ❌ |
| **Project & Client Profitability (Margin Engine)** | ✅ | ❌ | ❌ | ✅ | ❌ |
| **Salary Structures (View & Upsert)** | ✅ | ✅ | ❌ | ✅ | ❌ |
| **Run Monthly Payroll Batch & Mark Payslips Paid** | ✅ | ❌ | ❌ | ✅ | ❌ |
| **Employee Directory & Org Hierarchy (View)** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Create/Edit Employees & Reporting Managers** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Record Promotions, Demotions & Transfers** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Departments & Designations (Create/Edit)** | ✅ | ✅ | View Only | View Only | ❌ |
| **Users List & Create User** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Assign User Roles, Deactivate & Admin Password Reset** | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## Seeded Demo Accounts (Local Development)

When running locally with `SEED_DEMO_DATA=true`, the following accounts are pre-populated:

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **ADMIN** | Aarav Mehta (CEO) | `admin@openorg.com` | `Admin@123` |
| **HR** | Priya Nair (HR Lead) | `hr@openorg.com` | `Hr@123456` |
| **MANAGER** | Rohan Kulkarni (Eng Manager) | `manager@openorg.com` | `Manager@123` |
| **FINANCE** | Neha Kapoor (Finance Controller) | `finance@openorg.com` | `Finance@123` |
| **EMPLOYEE** | Alice Chen (Senior SWE) | `alice@openorg.com` | `Employee@123` |
| **EMPLOYEE** | Bob Martinez (SWE, Contractor) | `bob@openorg.com` | `Employee@123` |

---

## Global Workspace Shortcuts & Navigation

Every authenticated user has access to these shared Warm Atelier workspace tools:
- **Live Workday Capsule (Top Bar):** One-click **Clock In / Clock Out** with a live ticking shift timer visible on every screen.
- **Command Palette (`⌘K` / `Ctrl+K`):** Jump instantly to any permitted page or employee record from the keyboard.
- **Notifications Bell:** Live badge counter for pending leave/timesheet approvals and newly generated payslips.
- **Theme Switcher:** Toggle between **Warm Atelier (Light)** and **Candlelit Espresso (Dark)** modes at any time.
