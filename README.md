# OpenOrg HRMS — Self-Hosted Organization, Timesheet & Billing Management System

> A lightweight, open-source, self-hosted HRMS and operational management platform built as a **Java Spring Boot Modular Monolith** with **React (Vite + TypeScript)** and **PostgreSQL**.

OpenOrg HRMS is designed as a transparent, self-hosted alternative to proprietary tools like Zoho People for agencies, consulting teams, and growing organizations. It unifies employee lifecycle management, reporting hierarchies, leave/attendance, client/project allocations, timesheet approvals, and automated invoice generation—packaged to boot in under **1 GB of RAM** with a single `docker compose up` command.

---

## Key Features

### Core Modules (v1.0)
* **Authentication & RBAC (`user`):** JWT authentication with refresh tokens, role-based access control (`ADMIN`, `HR`, `MANAGER`, `FINANCE`, `EMPLOYEE`), and granular permission checks.
* **Organization & Departments (`department`):** Multi-department structure, designations, cost centers, and organizational reporting trees.
* **Employee Directory & Lifecycle (`employee`):** Employee profiles, reporting manager assignments (with cycle detection), onboarding/offboarding checklists, leave policies, balance ledgers, and attendance logs.
* **Clients, Projects & Allocations (`project`):** Client directory, project billing models (Time & Materials, Fixed Price, Retainer), employee/role billing rate cards, and team allocations.
* **Timesheets & Approvals (`project`):** Daily/weekly time tracking, billable vs. non-billable tagging, draft/submitted/approved/rejected workflows, and manager approval queues.
* **Billing & Invoicing (`billing`):** Automated invoice generation from approved billable timesheets, rate precedence resolution, tax calculations, payment status tracking, and downloadable PDF/HTML invoices.

### Planned (v2.0)
* **Payroll & Payslips (`payroll`):** Configurable salary components, batch payslip generation, and modular deduction rules.
* **Audit Trail & Webhooks (`shared`):** Immutable activity logs and outbound event webhooks (`timesheet.approved`, `invoice.issued`).

---

## Architecture Overview

OpenOrg HRMS follows a **Modular Monolith** architecture. Rather than incurring the operational and memory overhead of distributed microservices for self-hosted deployments, business domains are isolated into strict internal Java packages with clear boundaries and Flyway-managed PostgreSQL schemas.

```text
+-------------------------------------------------------------------+
|                        Nginx / Caddy (web)                        |
|           Serves React SPA + Reverse Proxies /api/*               |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|               Spring Boot Modular Monolith (api)                  |
|                                                                   |
|  +--------+  +------------+  +----------+  +---------+  +-------+ |
|  |  user  |  | department |  | employee |  | project |  |billing| |
|  +--------+  +------------+  +----------+  +---------+  +-------+ |
|  +--------------------------------------------------------------+ |
|  | shared (Security, Flyway, Bounded Thread Pools, Events)      | |
|  +--------------------------------------------------------------+ |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                      PostgreSQL 16 (db)                           |
|             Relational Storage + Flyway Migrations                |
+-------------------------------------------------------------------+