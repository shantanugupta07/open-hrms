# Employee Self-Service (`EMPLOYEE`) User Manual

**Demo Accounts:** `alice@openorg.com` or `bob@openorg.com` / `Employee@123`  
**Role Scope:** Daily attendance, leave management, weekly timesheets, assigned projects (rate-free), personal payslips, and account security.

---

## 1. Personal Dashboard (`/`)

Your calm daily home screen:
- **Editorial Daily Briefing:** Personalized greeting, current date, and 1-click links to **Request Leave** and **Log Time**.
- **Shift Studio & Persistent Live Workday Capsule:** Click **Clock In Now** (or **Clock In** in the top bar from any page) to start your live ticking shift timer. Click **Clock Out** when your workday wraps up.
- **Weekly Pulse & Leave Ledger:** Track your weekly logged hours against a 40h target (Billable vs. Internal) and see remaining days across Annual, Sick, and Casual leave.
- **Daily Hours Chart, Active Projects & Latest Payslip:** Visual summary of your week, current project allocations, and most recent payslip status.

![Employee Dashboard](screenshots/employee-dashboard.png)

---

## 2. Attendance & Leave (`/attendance-leave`)

Manage your workday logs and time off in one place:
- **Attendance History:** Review daily check-in time, check-out time, total worked hours, and attendance status (`PRESENT`, `HALF_DAY`, etc.).
- **Leave Balances:** View allocated, used, pending, and available days for every leave type (`ANNUAL`, `SICK`, `CASUAL`, `UNPAID`).
- **Apply for Leave:** Pick a leave type, start/end dates, and optional reason. Submitted requests appear as `PENDING` until reviewed by your manager or HR, and can be **Cancelled** while still pending.
- **Company Holiday Calendar:** View all upcoming company holidays for the year.

![Employee Attendance and Leave](screenshots/employee-attendance-leave.png)

---

## 3. My Timesheets (`/timesheets`)

Log and submit your weekly project hours:
- **Weekly Grid Navigation:** Step backward or forward by week and monitor your Billable vs. Non-Billable hours summary.
- **Log Time Entry:** Choose one of your allocated projects, work date, hours (up to 24h/day cap), billable flag, and a concise task summary.
- **Draft → Submit → Approved Flow:** Edit or delete `DRAFT` entries freely, then click **Submit** to send them to your Manager for approval. Rejected entries include reviewer feedback so you can revise and resubmit.

![Employee Timesheets](screenshots/employee-timesheets.png)

---

## 4. My Projects (`/my-projects`)

- View all active projects you are assigned to, including the **Client Name**, your **Role on Project**, **Allocation %**, and active dates.
- *Privacy by design:* Client billing rates and override hourly rates are never exposed on the employee project view.

![Employee My Projects](screenshots/employee-my-projects.png)

---

## 5. My Payslips (`/payroll`)

- View your personal payslip history with pay period, gross pay, tax & other deductions, net pay, and payment status (`GENERATED` or `PAID`).
- Click any payslip to open a clean, **printable HTML payslip** for your records or PDF export.

---

## 6. Profile, Security & Career History (`/settings`)

- **Display Picture:** Upload or remove your profile avatar (PNG/JPEG/WebP up to 2 MB).
- **Change Password:** Update your password securely by confirming your current password.
- **Career History:** View your immutable promotion, demotion, and transfer timeline recorded by HR.

![Employee Profile and Settings](screenshots/employee-settings.png)
