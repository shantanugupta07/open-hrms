-- =============================================================================
-- OpenOrg HRMS — 3-Year Realistic Historical Dataset (2024-01-01 to 2026-12-06)
-- =============================================================================
-- Standalone PostgreSQL SQL script (NO Flyway migration required).
-- Safe to run directly via psql against an initialized openorg_hrms schema.
--
-- Usage (Docker):
--   docker exec -i openorg-hrms-db psql -U openorg -d openorg_hrms < scripts/seed_3_years_data.sql
--
-- Usage (Local Postgres):
--   psql -h localhost -U openorg -d openorg_hrms -f scripts/seed_3_years_data.sql
--
-- Demo Logins (all preserved + 10 additional team members):
--   Admin:    admin@openorg.com    / Admin@123
--   HR:       hr@openorg.com       / Hr@123456
--   Manager:  manager@openorg.com  / Manager@123
--   Finance:  finance@openorg.com  / Finance@123
--   Employee: alice@openorg.com    / Employee@123  (and all other staff)
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Static Reference Tables (idempotent if already populated)
-- -----------------------------------------------------------------------------
INSERT INTO roles (name, description, created_by) VALUES
    ('ADMIN',    'Full system administration and configuration access', 'seed_3y'),
    ('HR',       'Employee lifecycle, departments, leave policies, and onboarding', 'seed_3y'),
    ('MANAGER',  'Team management, leave approvals, and timesheet approvals', 'seed_3y'),
    ('FINANCE',  'Billing, invoicing, payment tracking, and financial analytics', 'seed_3y'),
    ('EMPLOYEE', 'Self-service profile, attendance, leave, and timesheet submission', 'seed_3y')
ON CONFLICT (name) DO NOTHING;

INSERT INTO leave_types (code, name, default_annual_allocation, paid, created_by) VALUES
    ('ANNUAL', 'Annual Leave', 18.00, TRUE,  'seed_3y'),
    ('SICK',   'Sick Leave',   10.00, TRUE,  'seed_3y'),
    ('CASUAL', 'Casual Leave',  6.00, TRUE,  'seed_3y'),
    ('UNPAID', 'Unpaid Leave',  0.00, FALSE, 'seed_3y')
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Main 3-Year Procedural Seed Block
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    -- Roles
    r_admin    UUID;
    r_hr       UUID;
    r_manager  UUID;
    r_finance  UUID;
    r_employee UUID;

    -- Departments
    d_exec   UUID;
    d_eng    UUID;
    d_plat   UUID;
    d_data   UUID;
    d_design UUID;
    d_hr     UUID;
    d_fin    UUID;

    -- Designations
    des_ceo        UUID;
    des_eng_mgr    UUID;
    des_data_mgr   UUID;
    des_sr_swe     UUID;
    des_swe        UUID;
    des_staff_swe  UUID;
    des_ml_eng     UUID;
    des_fe_eng     UUID;
    des_qa_eng     UUID;
    des_design_ld  UUID;
    des_hr_lead    UUID;
    des_fin_ctrl   UUID;
    des_intern     UUID;

    -- Key Employees
    e_admin   UUID;
    e_hr      UUID;
    e_mgr     UUID;
    e_fin     UUID;
    e_alice   UUID;
    e_bob     UUID;
    e_data_m  UUID;
    e_design  UUID;
    e_emp7    UUID;
    e_emp8    UUID;
    e_emp9    UUID;
    e_emp10   UUID;
    e_emp11   UUID;
    e_emp12   UUID;
    e_emp13   UUID;
    e_emp14   UUID;
    e_emp15   UUID;
    e_emp16   UUID;

    -- Clients
    c_acme      UUID;
    c_globex    UUID;
    c_northstar UUID;
    c_verdant   UUID;
    c_helio     UUID;

    -- Projects
    p_acme_cloud   UUID;
    p_globex_web   UUID;
    p_int_plat     UUID;
    p_ns_ledger    UUID;
    p_ns_mobile    UUID;
    p_verdant_ai   UUID;
    p_helio_ret    UUID;
    p_acme_legacy  UUID;

    -- Leave Types
    lt_annual UUID;
    lt_sick   UUID;
    lt_casual UUID;
    lt_unpaid UUID;

    -- Password Hashes (Spring Security BCrypt compatible)
    pw_admin   TEXT := crypt('Admin@123',    gen_salt('bf', 10));
    pw_hr      TEXT := crypt('Hr@123456',    gen_salt('bf', 10));
    pw_mgr     TEXT := crypt('Manager@123',  gen_salt('bf', 10));
    pw_fin     TEXT := crypt('Finance@123',  gen_salt('bf', 10));
    pw_emp     TEXT := crypt('Employee@123', gen_salt('bf', 10));

    -- Loop variables
    yr           INT;
    mo           INT;
    d_cursor     DATE;
    d_start      DATE;
    d_end        DATE;
    emp_rec      RECORD;
    alloc_rec    RECORD;
    proj_rec     RECORD;
    inv_rec      RECORD;
    v_user_id    UUID;
    v_inv_id     UUID;
    v_inv_seq    INT;
    v_inv_num    TEXT;
    v_subtotal   NUMERIC(12,2);
    v_tax        NUMERIC(12,2);
    v_total      NUMERIC(12,2);
    v_paid       NUMERIC(12,2);
    v_inv_status TEXT;
    v_issue_dt   DATE;
    v_due_dt     DATE;
    v_ts_status  TEXT;
    v_hrs        NUMERIC(5,2);
    v_in_min     INT;
    v_work_min   INT;
    v_att_status TEXT;
    v_gross      NUMERIC(12,2);
    v_tax_ded    NUMERIC(12,2);
    v_tot_ded    NUMERIC(12,2);
    v_net        NUMERIC(12,2);
    v_pay_status TEXT;
    v_paid_at    TIMESTAMPTZ;
    v_tasks      TEXT[] := ARRAY[
        'API architecture & service implementation',
        'Database query tuning & index optimization',
        'Frontend component craft & responsive polish',
        'Automated integration tests & CI hardening',
        'Client sprint review, discovery & technical design',
        'Cloud infrastructure Terraform & observability',
        'Security audit fixes & performance profiling',
        'Production release support & incident triage'
    ];
    v_day_hash   INT;
BEGIN
    -- Load role IDs
    SELECT id INTO r_admin    FROM roles WHERE name = 'ADMIN';
    SELECT id INTO r_hr       FROM roles WHERE name = 'HR';
    SELECT id INTO r_manager  FROM roles WHERE name = 'MANAGER';
    SELECT id INTO r_finance  FROM roles WHERE name = 'FINANCE';
    SELECT id INTO r_employee FROM roles WHERE name = 'EMPLOYEE';

    -- Load leave type IDs
    SELECT id INTO lt_annual FROM leave_types WHERE code = 'ANNUAL';
    SELECT id INTO lt_sick   FROM leave_types WHERE code = 'SICK';
    SELECT id INTO lt_casual FROM leave_types WHERE code = 'CASUAL';
    SELECT id INTO lt_unpaid FROM leave_types WHERE code = 'UNPAID';

    -- -------------------------------------------------------------------------
    -- A. Departments (7)
    -- -------------------------------------------------------------------------
    INSERT INTO departments (code, name, cost_center, parent_department_id, active, created_by)
    VALUES ('EXEC', 'Executive', 'CC-100', NULL, TRUE, 'seed_3y')
    ON CONFLICT (code) DO NOTHING;
    SELECT id INTO d_exec FROM departments WHERE code = 'EXEC';

    INSERT INTO departments (code, name, cost_center, parent_department_id, active, created_by)
    VALUES
        ('ENG',    'Engineering',          'CC-200', d_exec, TRUE, 'seed_3y'),
        ('HR',     'People Operations',    'CC-300', d_exec, TRUE, 'seed_3y'),
        ('FIN',    'Finance & Billing',    'CC-400', d_exec, TRUE, 'seed_3y'),
        ('DESIGN', 'Product Design',       'CC-500', d_exec, TRUE, 'seed_3y')
    ON CONFLICT (code) DO NOTHING;

    SELECT id INTO d_eng    FROM departments WHERE code = 'ENG';
    SELECT id INTO d_hr     FROM departments WHERE code = 'HR';
    SELECT id INTO d_fin    FROM departments WHERE code = 'FIN';
    SELECT id INTO d_design FROM departments WHERE code = 'DESIGN';

    INSERT INTO departments (code, name, cost_center, parent_department_id, active, created_by)
    VALUES
        ('PLAT', 'Platform Engineering',  'CC-210', d_eng, TRUE, 'seed_3y'),
        ('DATA', 'Data & AI Engineering', 'CC-220', d_eng, TRUE, 'seed_3y')
    ON CONFLICT (code) DO NOTHING;

    SELECT id INTO d_plat FROM departments WHERE code = 'PLAT';
    SELECT id INTO d_data FROM departments WHERE code = 'DATA';

    -- -------------------------------------------------------------------------
    -- B. Designations (13) — idempotent lookup by title
    -- -------------------------------------------------------------------------
    CREATE TEMP TABLE tmp_desig(title TEXT, lvl TEXT, dept UUID) ON COMMIT DROP;
    INSERT INTO tmp_desig VALUES
        ('Chief Executive Officer',  'L7', d_exec),
        ('Engineering Manager',      'L6', d_eng),
        ('Data Engineering Manager', 'L6', d_data),
        ('Staff Software Engineer',  'L6', d_plat),
        ('Senior Software Engineer', 'L5', d_plat),
        ('Software Engineer',        'L4', d_plat),
        ('Senior ML Engineer',       'L5', d_data),
        ('Frontend Engineer',        'L4', d_plat),
        ('QA Automation Engineer',   'L4', d_eng),
        ('Principal Product Designer','L5', d_design),
        ('HR Lead',                  'L5', d_hr),
        ('Finance Controller',       'L5', d_fin),
        ('Engineering Intern',       'L2', d_plat);

    INSERT INTO designations (title, level, department_id, active, created_by)
    SELECT t.title, t.lvl, t.dept, TRUE, 'seed_3y'
    FROM tmp_desig t
    WHERE NOT EXISTS (SELECT 1 FROM designations d WHERE lower(d.title) = lower(t.title));

    SELECT id INTO des_ceo       FROM designations WHERE title = 'Chief Executive Officer' LIMIT 1;
    SELECT id INTO des_eng_mgr   FROM designations WHERE title = 'Engineering Manager' LIMIT 1;
    SELECT id INTO des_data_mgr  FROM designations WHERE title = 'Data Engineering Manager' LIMIT 1;
    SELECT id INTO des_staff_swe FROM designations WHERE title = 'Staff Software Engineer' LIMIT 1;
    SELECT id INTO des_sr_swe    FROM designations WHERE title = 'Senior Software Engineer' LIMIT 1;
    SELECT id INTO des_swe       FROM designations WHERE title = 'Software Engineer' LIMIT 1;
    SELECT id INTO des_ml_eng    FROM designations WHERE title = 'Senior ML Engineer' LIMIT 1;
    SELECT id INTO des_fe_eng    FROM designations WHERE title = 'Frontend Engineer' LIMIT 1;
    SELECT id INTO des_qa_eng    FROM designations WHERE title = 'QA Automation Engineer' LIMIT 1;
    SELECT id INTO des_design_ld FROM designations WHERE title = 'Principal Product Designer' LIMIT 1;
    SELECT id INTO des_hr_lead   FROM designations WHERE title = 'HR Lead' LIMIT 1;
    SELECT id INTO des_fin_ctrl  FROM designations WHERE title = 'Finance Controller' LIMIT 1;
    SELECT id INTO des_intern    FROM designations WHERE title = 'Engineering Intern' LIMIT 1;

    -- -------------------------------------------------------------------------
    -- C. Users (16) + User Roles + Employees (16)
    -- -------------------------------------------------------------------------
    CREATE TEMP TABLE tmp_staff (
        code       TEXT,
        first_name TEXT,
        last_name  TEXT,
        email      TEXT,
        phone      TEXT,
        pw_hash    TEXT,
        dept_id    UUID,
        desig_id   UUID,
        mgr_code   TEXT,
        emp_type   TEXT,
        emp_status TEXT,
        join_dt    DATE,
        exit_dt    DATE,
        role_list  TEXT[],
        base_sal   NUMERIC(12,2),
        housing    NUMERIC(12,2),
        transport  NUMERIC(12,2),
        tax_pct    NUMERIC(5,2)
    ) ON COMMIT DROP;

    INSERT INTO tmp_staff VALUES
        ('EMP-001', 'Aarav',   'Mehta',     'admin@openorg.com',   '+1-555-0101', pw_admin, d_exec,   des_ceo,       NULL,      'FULL_TIME',  'ACTIVE',   '2023-01-10', NULL,         ARRAY['ADMIN','EMPLOYEE'],   13500, 1500, 400, 22.0),
        ('EMP-002', 'Priya',   'Nair',      'hr@openorg.com',      '+1-555-0102', pw_hr,    d_hr,     des_hr_lead,   'EMP-001', 'FULL_TIME',  'ACTIVE',   '2023-03-15', NULL,         ARRAY['HR','EMPLOYEE'],       8500, 1000, 300, 18.0),
        ('EMP-003', 'Rohan',   'Kulkarni',  'manager@openorg.com', '+1-555-0103', pw_mgr,   d_eng,    des_eng_mgr,   'EMP-001', 'FULL_TIME',  'ACTIVE',   '2023-04-01', NULL,         ARRAY['MANAGER','EMPLOYEE'], 10500, 1200, 350, 20.0),
        ('EMP-004', 'Neha',    'Kapoor',    'finance@openorg.com', '+1-555-0104', pw_fin,   d_fin,    des_fin_ctrl,  'EMP-001', 'FULL_TIME',  'ACTIVE',   '2023-06-01', NULL,         ARRAY['FINANCE','EMPLOYEE'],  9000, 1000, 300, 18.0),
        ('EMP-005', 'Alice',   'Chen',      'alice@openorg.com',   '+1-555-0105', pw_emp,   d_plat,   des_sr_swe,    'EMP-003', 'FULL_TIME',  'ACTIVE',   '2023-09-01', NULL,         ARRAY['EMPLOYEE'],            9200, 1000, 300, 18.0),
        ('EMP-006', 'Bob',     'Martinez',  'bob@openorg.com',     '+1-555-0106', pw_emp,   d_plat,   des_swe,       'EMP-003', 'CONTRACTOR', 'ACTIVE',   '2024-01-15', NULL,         ARRAY['EMPLOYEE'],            7400,  800, 250, 15.0),
        ('EMP-007', 'Maya',    'Deshmukh',  'maya@openorg.com',    '+1-555-0107', pw_mgr,   d_data,   des_data_mgr,  'EMP-001', 'FULL_TIME',  'ACTIVE',   '2023-08-01', NULL,         ARRAY['MANAGER','EMPLOYEE'], 10200, 1100, 350, 20.0),
        ('EMP-008', 'Liam',    'OConnor',   'liam@openorg.com',    '+1-555-0108', pw_emp,   d_plat,   des_staff_swe, 'EMP-003', 'FULL_TIME',  'ACTIVE',   '2023-11-01', NULL,         ARRAY['EMPLOYEE'],           10800, 1200, 350, 20.0),
        ('EMP-009', 'Sophia',  'Patel',     'sophia@openorg.com',  '+1-555-0109', pw_emp,   d_data,   des_ml_eng,    'EMP-007', 'FULL_TIME',  'ACTIVE',   '2024-02-01', NULL,         ARRAY['EMPLOYEE'],            9600, 1000, 300, 19.0),
        ('EMP-010', 'Daniel',  'Kim',       'daniel@openorg.com',  '+1-555-0110', pw_emp,   d_design, des_design_ld, 'EMP-001', 'FULL_TIME',  'ACTIVE',   '2024-03-01', NULL,         ARRAY['EMPLOYEE'],            8800,  900, 300, 18.0),
        ('EMP-011', 'Ananya',  'Iyer',      'ananya@openorg.com',  '+1-555-0111', pw_emp,   d_plat,   des_fe_eng,    'EMP-003', 'FULL_TIME',  'ACTIVE',   '2024-06-10', NULL,         ARRAY['EMPLOYEE'],            7600,  800, 250, 16.0),
        ('EMP-012', 'Marcus',  'Vance',     'marcus@openorg.com',  '+1-555-0112', pw_emp,   d_data,   des_ml_eng,    'EMP-007', 'FULL_TIME',  'ACTIVE',   '2024-09-02', NULL,         ARRAY['EMPLOYEE'],            9100,  950, 300, 18.0),
        ('EMP-013', 'Elena',   'Rossi',     'elena@openorg.com',   '+1-555-0113', pw_emp,   d_eng,    des_qa_eng,    'EMP-003', 'FULL_TIME',  'ACTIVE',   '2025-01-13', NULL,         ARRAY['EMPLOYEE'],            6900,  750, 250, 15.0),
        ('EMP-014', 'Kabir',   'Verma',     'kabir@openorg.com',   '+1-555-0114', pw_emp,   d_plat,   des_swe,       'EMP-003', 'FULL_TIME',  'ACTIVE',   '2025-04-07', NULL,         ARRAY['EMPLOYEE'],            7200,  750, 250, 15.0),
        ('EMP-015', 'Chloe',   'Bennett',   'chloe@openorg.com',   '+1-555-0115', pw_emp,   d_plat,   des_intern,    'EMP-003', 'INTERN',     'ACTIVE',   '2026-01-12', NULL,         ARRAY['EMPLOYEE'],            3400,  300, 150,  8.0),
        ('EMP-016', 'Vikram',  'Joshi',     'vikram@openorg.com',  '+1-555-0116', pw_emp,   d_plat,   des_swe,       'EMP-003', 'FULL_TIME',  'RESIGNED', '2024-01-08', '2025-08-29', ARRAY['EMPLOYEE'],            7800,  800, 250, 16.0);

    FOR emp_rec IN SELECT * FROM tmp_staff LOOP
        INSERT INTO users (email, password_hash, full_name, active, created_by)
        VALUES (
            emp_rec.email,
            emp_rec.pw_hash,
            emp_rec.first_name || ' ' || emp_rec.last_name,
            (emp_rec.emp_status = 'ACTIVE'),
            'seed_3y'
        )
        ON CONFLICT (email) DO NOTHING;

        SELECT id INTO v_user_id FROM users WHERE email = emp_rec.email;

        -- Assign roles
        IF 'ADMIN'    = ANY(emp_rec.role_list) THEN INSERT INTO user_roles VALUES (v_user_id, r_admin)    ON CONFLICT DO NOTHING; END IF;
        IF 'HR'       = ANY(emp_rec.role_list) THEN INSERT INTO user_roles VALUES (v_user_id, r_hr)       ON CONFLICT DO NOTHING; END IF;
        IF 'MANAGER'  = ANY(emp_rec.role_list) THEN INSERT INTO user_roles VALUES (v_user_id, r_manager)  ON CONFLICT DO NOTHING; END IF;
        IF 'FINANCE'  = ANY(emp_rec.role_list) THEN INSERT INTO user_roles VALUES (v_user_id, r_finance)  ON CONFLICT DO NOTHING; END IF;
        IF 'EMPLOYEE' = ANY(emp_rec.role_list) THEN INSERT INTO user_roles VALUES (v_user_id, r_employee) ON CONFLICT DO NOTHING; END IF;

        -- Insert employee
        INSERT INTO employees (
            employee_code, user_id, first_name, last_name, work_email, phone,
            department_id, designation_id, employment_type, employment_status,
            join_date, exit_date, created_by
        ) VALUES (
            emp_rec.code, v_user_id, emp_rec.first_name, emp_rec.last_name, emp_rec.email, emp_rec.phone,
            emp_rec.dept_id, emp_rec.desig_id, emp_rec.emp_type, emp_rec.emp_status,
            emp_rec.join_dt, emp_rec.exit_dt, 'seed_3y'
        )
        ON CONFLICT (employee_code) DO NOTHING;
    END LOOP;

    -- Wire reporting managers
    UPDATE employees e
    SET reporting_manager_id = m.id
    FROM tmp_staff t
    JOIN employees m ON m.employee_code = t.mgr_code
    WHERE e.employee_code = t.code
      AND e.reporting_manager_id IS NULL;

    -- Load key employee IDs
    SELECT id INTO e_admin  FROM employees WHERE employee_code = 'EMP-001';
    SELECT id INTO e_hr     FROM employees WHERE employee_code = 'EMP-002';
    SELECT id INTO e_mgr    FROM employees WHERE employee_code = 'EMP-003';
    SELECT id INTO e_fin    FROM employees WHERE employee_code = 'EMP-004';
    SELECT id INTO e_alice  FROM employees WHERE employee_code = 'EMP-005';
    SELECT id INTO e_bob    FROM employees WHERE employee_code = 'EMP-006';
    SELECT id INTO e_data_m FROM employees WHERE employee_code = 'EMP-007';
    SELECT id INTO e_emp8   FROM employees WHERE employee_code = 'EMP-008';
    SELECT id INTO e_emp9   FROM employees WHERE employee_code = 'EMP-009';
    SELECT id INTO e_design FROM employees WHERE employee_code = 'EMP-010';
    SELECT id INTO e_emp11  FROM employees WHERE employee_code = 'EMP-011';
    SELECT id INTO e_emp12  FROM employees WHERE employee_code = 'EMP-012';
    SELECT id INTO e_emp13  FROM employees WHERE employee_code = 'EMP-013';
    SELECT id INTO e_emp14  FROM employees WHERE employee_code = 'EMP-014';
    SELECT id INTO e_emp15  FROM employees WHERE employee_code = 'EMP-015';
    SELECT id INTO e_emp16  FROM employees WHERE employee_code = 'EMP-016';

    -- -------------------------------------------------------------------------
    -- D. Salary Structures (16)
    -- -------------------------------------------------------------------------
    FOR emp_rec IN
        SELECT e.id AS emp_id, t.base_sal, t.housing, t.transport, t.tax_pct, t.join_dt, (t.emp_status = 'ACTIVE') AS is_active
        FROM tmp_staff t
        JOIN employees e ON e.employee_code = t.code
    LOOP
        INSERT INTO salary_structures (
            employee_id, currency, base_salary, housing_allowance, transport_allowance,
            other_allowances, tax_deduction_percent, other_deductions, effective_from, active, created_by
        ) VALUES (
            emp_rec.emp_id, 'USD', emp_rec.base_sal, emp_rec.housing, emp_rec.transport,
            200.00, emp_rec.tax_pct, 150.00, GREATEST(emp_rec.join_dt, DATE '2024-01-01'), emp_rec.is_active, 'seed_3y'
        )
        ON CONFLICT (employee_id) DO NOTHING;
    END LOOP;

    -- -------------------------------------------------------------------------
    -- E. Company Holidays (2024, 2025, 2026 — 8 per year = 24 holidays)
    -- -------------------------------------------------------------------------
    FOR yr IN 2024..2026 LOOP
        INSERT INTO holidays (holiday_date, name, optional_holiday, created_by) VALUES
            (make_date(yr,  1,  1), 'New Year''s Day',             FALSE, 'seed_3y'),
            (make_date(yr,  1, 26), 'Republic Day',                FALSE, 'seed_3y'),
            (make_date(yr,  3, 29), 'Spring Holiday',              TRUE,  'seed_3y'),
            (make_date(yr,  5,  1), 'International Workers'' Day', FALSE, 'seed_3y'),
            (make_date(yr,  8, 15), 'Independence Day',            FALSE, 'seed_3y'),
            (make_date(yr, 10, 31), 'Festival of Lights',          TRUE,  'seed_3y'),
            (make_date(yr, 11, 26), 'Thanksgiving Break',          FALSE, 'seed_3y'),
            (make_date(yr, 12, 25), 'Christmas Day',               FALSE, 'seed_3y')
        ON CONFLICT (holiday_date) DO NOTHING;
    END LOOP;

    -- -------------------------------------------------------------------------
    -- F. Leave Balances (2024, 2025, 2026) & Historical + Pending Leave Requests
    -- -------------------------------------------------------------------------
    FOR yr IN 2024..2026 LOOP
        INSERT INTO leave_balances (employee_id, leave_type_id, year, allocated_days, used_days, pending_days, version, created_by)
        SELECT e.id, lt.id, yr, lt.default_annual_allocation, 0, 0, 0, 'seed_3y'
        FROM employees e
        CROSS JOIN leave_types lt
        WHERE EXTRACT(YEAR FROM e.join_date) <= yr
          AND (e.exit_date IS NULL OR EXTRACT(YEAR FROM e.exit_date) >= yr)
        ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING;
    END LOOP;

    -- Seed realistic approved historical leave requests across 2024-2026 (only if few exist)
    IF (SELECT count(*) FROM leave_requests WHERE created_by = 'seed_3y') = 0 THEN
        FOR emp_rec IN SELECT id, employee_code, join_date, exit_date, reporting_manager_id FROM employees LOOP
            v_day_hash := abs(hashtext(emp_rec.employee_code));
            FOR yr IN 2024..2026 LOOP
                CONTINUE WHEN EXTRACT(YEAR FROM emp_rec.join_date) > yr;
                CONTINUE WHEN emp_rec.exit_date IS NOT NULL AND EXTRACT(YEAR FROM emp_rec.exit_date) < yr;

                -- 1) Spring Annual Leave (3 days)
                d_start := make_date(yr, 4, 6 + (v_day_hash % 12));
                IF d_start >= emp_rec.join_date AND (emp_rec.exit_date IS NULL OR d_start < emp_rec.exit_date) THEN
                    INSERT INTO leave_requests (
                        employee_id, leave_type_id, start_date, end_date, total_days,
                        reason, status, reviewer_id, review_comment, reviewed_at, created_by
                    ) VALUES (
                        emp_rec.id, lt_annual, d_start, d_start + 2, 3.00,
                        'Spring family vacation', 'APPROVED', COALESCE(emp_rec.reporting_manager_id, e_admin),
                        'Enjoy your time off!', d_start - 5, 'seed_3y'
                    );
                END IF;

                -- 2) Summer Sick Leave (2 days)
                d_start := make_date(yr, 7, 10 + (v_day_hash % 14));
                IF d_start >= emp_rec.join_date AND (emp_rec.exit_date IS NULL OR d_start < emp_rec.exit_date) THEN
                    INSERT INTO leave_requests (
                        employee_id, leave_type_id, start_date, end_date, total_days,
                        reason, status, reviewer_id, review_comment, reviewed_at, created_by
                    ) VALUES (
                        emp_rec.id, lt_sick, d_start, d_start + 1, 2.00,
                        'Medical recovery', 'APPROVED', COALESCE(emp_rec.reporting_manager_id, e_admin),
                        'Get well soon.', d_start, 'seed_3y'
                    );
                END IF;

                -- 3) Autumn Annual Leave (4 days)
                d_start := make_date(yr, 10, 5 + (v_day_hash % 15));
                IF d_start >= emp_rec.join_date AND (emp_rec.exit_date IS NULL OR d_start < emp_rec.exit_date) THEN
                    INSERT INTO leave_requests (
                        employee_id, leave_type_id, start_date, end_date, total_days,
                        reason, status, reviewer_id, review_comment, reviewed_at, created_by
                    ) VALUES (
                        emp_rec.id, lt_annual, d_start, d_start + 3, 4.00,
                        'Autumn travel & rest', 'APPROVED', COALESCE(emp_rec.reporting_manager_id, e_admin),
                        'Approved.', d_start - 7, 'seed_3y'
                    );
                END IF;
            END LOOP;
        END LOOP;

        -- Upcoming PENDING leave requests for Dec 2026 approval queues
        INSERT INTO leave_requests (employee_id, leave_type_id, start_date, end_date, total_days, reason, status, created_by) VALUES
            (e_alice, lt_annual, DATE '2026-12-21', DATE '2026-12-23', 3.00, 'Year-end holiday travel', 'PENDING', 'seed_3y'),
            (e_emp11, lt_casual, DATE '2026-12-14', DATE '2026-12-15', 2.00, 'Personal errands',        'PENDING', 'seed_3y'),
            (e_emp9,  lt_annual, DATE '2026-12-28', DATE '2026-12-30', 3.00, 'Winter break',            'PENDING', 'seed_3y');

        -- Sync leave_balances used_days and pending_days from leave_requests
        UPDATE leave_balances lb
        SET used_days = COALESCE((
                SELECT SUM(lr.total_days)
                FROM leave_requests lr
                WHERE lr.employee_id = lb.employee_id
                  AND lr.leave_type_id = lb.leave_type_id
                  AND EXTRACT(YEAR FROM lr.start_date) = lb.year
                  AND lr.status = 'APPROVED'
            ), 0),
            pending_days = COALESCE((
                SELECT SUM(lr.total_days)
                FROM leave_requests lr
                WHERE lr.employee_id = lb.employee_id
                  AND lr.leave_type_id = lb.leave_type_id
                  AND EXTRACT(YEAR FROM lr.start_date) = lb.year
                  AND lr.status = 'PENDING'
            ), 0);
    END IF;

    -- -------------------------------------------------------------------------
    -- G. Attendance Logs (3 years of weekdays: 2024-01-01 .. 2026-12-04)
    -- -------------------------------------------------------------------------
    FOR emp_rec IN SELECT id, employee_code, join_date, exit_date FROM employees LOOP
        d_start := GREATEST(emp_rec.join_date, DATE '2024-01-01');
        d_end   := LEAST(COALESCE(emp_rec.exit_date, DATE '2026-12-04'), DATE '2026-12-04');
        v_day_hash := abs(hashtext(emp_rec.employee_code));

        INSERT INTO attendance_logs (
            employee_id, work_date, check_in_at, check_out_at, work_minutes, status, notes, created_by
        )
        SELECT
            emp_rec.id,
            gs::date AS work_date,
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM leave_requests lr
                    WHERE lr.employee_id = emp_rec.id
                      AND lr.status = 'APPROVED'
                      AND gs::date BETWEEN lr.start_date AND lr.end_date
                ) THEN NULL
                ELSE (gs::date + TIME '09:00:00' + (((v_day_hash + EXTRACT(DOY FROM gs)::int) % 35) || ' minutes')::interval) AT TIME ZONE 'UTC'
            END,
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM leave_requests lr
                    WHERE lr.employee_id = emp_rec.id
                      AND lr.status = 'APPROVED'
                      AND gs::date BETWEEN lr.start_date AND lr.end_date
                ) THEN NULL
                WHEN ((v_day_hash + EXTRACT(DOY FROM gs)::int) % 47) = 0 THEN
                    (gs::date + TIME '13:30:00') AT TIME ZONE 'UTC'
                ELSE
                    (gs::date + TIME '17:30:00' + (((v_day_hash + EXTRACT(DOY FROM gs)::int * 3) % 45) || ' minutes')::interval) AT TIME ZONE 'UTC'
            END,
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM leave_requests lr
                    WHERE lr.employee_id = emp_rec.id
                      AND lr.status = 'APPROVED'
                      AND gs::date BETWEEN lr.start_date AND lr.end_date
                ) THEN 0
                WHEN ((v_day_hash + EXTRACT(DOY FROM gs)::int) % 47) = 0 THEN 270
                ELSE 495 + ((v_day_hash + EXTRACT(DOY FROM gs)::int) % 45)
            END,
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM leave_requests lr
                    WHERE lr.employee_id = emp_rec.id
                      AND lr.status = 'APPROVED'
                      AND gs::date BETWEEN lr.start_date AND lr.end_date
                ) THEN 'ON_LEAVE'
                WHEN ((v_day_hash + EXTRACT(DOY FROM gs)::int) % 47) = 0 THEN 'HALF_DAY'
                WHEN ((v_day_hash + EXTRACT(DOY FROM gs)::int) % 61) = 0 THEN 'REGULARIZED'
                ELSE 'PRESENT'
            END,
            CASE
                WHEN ((v_day_hash + EXTRACT(DOY FROM gs)::int) % 61) = 0 THEN 'Regularized after client onsite'
                ELSE NULL
            END,
            'seed_3y'
        FROM generate_series(d_start, d_end, interval '1 day') gs
        WHERE EXTRACT(ISODOW FROM gs) BETWEEN 1 AND 5
          AND NOT EXISTS (SELECT 1 FROM holidays h WHERE h.holiday_date = gs::date)
        ON CONFLICT (employee_id, work_date) DO NOTHING;
    END LOOP;

    -- -------------------------------------------------------------------------
    -- H. Clients (5), Projects (8), Allocations (22)
    -- -------------------------------------------------------------------------
    INSERT INTO clients (code, name, contact_name, contact_email, billing_currency, billing_address, active, created_by) VALUES
        ('ACME',      'Acme Corp',          'Sarah Jenkins',  'billing@acme.example',      'USD', '100 Market St, San Francisco, CA',     TRUE, 'seed_3y'),
        ('GLOBEX',    'Globex Systems',     'Lukas Weber',    'ap@globex.example',         'EUR', 'Friedrichstrasse 42, Berlin',          TRUE, 'seed_3y'),
        ('NORTHSTAR', 'Northstar FinTech',  'Rachel Sterling','finance@northstar.example', 'USD', '350 Hudson St, New York, NY',          TRUE, 'seed_3y'),
        ('VERDANT',   'Verdant Health',     'Dr. Omar Farooq','ap@verdanthealth.example',  'USD', '220 Boylston St, Boston, MA',          TRUE, 'seed_3y'),
        ('HELIO',     'Helio Retail Group', 'Claire Davies',  'accounts@helio.example',    'GBP', '18 Bishopsgate, London',               TRUE, 'seed_3y')
    ON CONFLICT (code) DO NOTHING;

    SELECT id INTO c_acme      FROM clients WHERE code = 'ACME';
    SELECT id INTO c_globex    FROM clients WHERE code = 'GLOBEX';
    SELECT id INTO c_northstar FROM clients WHERE code = 'NORTHSTAR';
    SELECT id INTO c_verdant   FROM clients WHERE code = 'VERDANT';
    SELECT id INTO c_helio     FROM clients WHERE code = 'HELIO';

    INSERT INTO projects (client_id, code, name, project_type, default_hourly_rate, start_date, end_date, status, created_by) VALUES
        (c_acme,      'ACME-CLOUD',  'Acme Cloud Migration',      'TIME_AND_MATERIALS', 135.00, '2024-01-01', '2026-12-31', 'ACTIVE',    'seed_3y'),
        (c_globex,    'GLOBEX-WEB',  'Globex Customer Portal',    'TIME_AND_MATERIALS', 120.00, '2024-02-01', '2026-12-31', 'ACTIVE',    'seed_3y'),
        (c_acme,      'INT-PLAT',    'Internal Platform R&D',     'NON_BILLABLE',         0.00, '2024-01-01', NULL,         'ACTIVE',    'seed_3y'),
        (c_northstar, 'NS-LEDGER',   'Northstar Core Ledger',     'TIME_AND_MATERIALS', 155.00, '2024-03-01', '2026-12-31', 'ACTIVE',    'seed_3y'),
        (c_northstar, 'NS-MOBILE',   'Northstar Mobile App',      'FIXED_PRICE',        110.00, '2024-06-01', '2025-12-31', 'COMPLETED', 'seed_3y'),
        (c_verdant,   'VERDANT-AI',  'Verdant Clinical AI Suite', 'TIME_AND_MATERIALS', 148.00, '2024-04-01', '2026-12-31', 'ACTIVE',    'seed_3y'),
        (c_helio,     'HELIO-RET',   'Helio Support Retainer',    'RETAINER',            68.00, '2025-01-01', '2026-12-31', 'ACTIVE',    'seed_3y'),
        (c_acme,      'ACME-LEGACY', 'Acme ERP Sunset',           'FIXED_PRICE',        125.00, '2024-01-01', '2024-12-31', 'COMPLETED', 'seed_3y')
    ON CONFLICT (code) DO NOTHING;

    SELECT id INTO p_acme_cloud  FROM projects WHERE code = 'ACME-CLOUD';
    SELECT id INTO p_globex_web  FROM projects WHERE code = 'GLOBEX-WEB';
    SELECT id INTO p_int_plat    FROM projects WHERE code = 'INT-PLAT';
    SELECT id INTO p_ns_ledger   FROM projects WHERE code = 'NS-LEDGER';
    SELECT id INTO p_ns_mobile   FROM projects WHERE code = 'NS-MOBILE';
    SELECT id INTO p_verdant_ai  FROM projects WHERE code = 'VERDANT-AI';
    SELECT id INTO p_helio_ret   FROM projects WHERE code = 'HELIO-RET';
    SELECT id INTO p_acme_legacy FROM projects WHERE code = 'ACME-LEGACY';

    -- Project Allocations (rate cards)
    INSERT INTO project_allocations (project_id, employee_id, role_on_project, override_hourly_rate, allocation_percent, start_date, end_date, active, created_by) VALUES
        (p_acme_cloud,  e_alice,  'Senior Backend Engineer', 145.00, 80, '2024-01-01', NULL,         TRUE,  'seed_3y'),
        (p_int_plat,    e_alice,  'Platform Contributor',    NULL,   20, '2024-01-01', NULL,         TRUE,  'seed_3y'),
        (p_acme_cloud,  e_bob,    'Cloud Engineer',          NULL,   50, '2024-01-15', NULL,         TRUE,  'seed_3y'),
        (p_globex_web,  e_bob,    'Frontend Engineer',       115.00, 50, '2024-02-01', NULL,         TRUE,  'seed_3y'),
        (p_acme_cloud,  e_mgr,    'Engagement Lead',         165.00, 40, '2024-01-01', NULL,         TRUE,  'seed_3y'),
        (p_ns_ledger,   e_emp8,   'Staff Architect',         175.00, 80, '2024-03-01', NULL,         TRUE,  'seed_3y'),
        (p_int_plat,    e_emp8,   'Architecture Review',     NULL,   20, '2024-03-01', NULL,         TRUE,  'seed_3y'),
        (p_verdant_ai,  e_data_m, 'AI Delivery Lead',        170.00, 50, '2024-04-01', NULL,         TRUE,  'seed_3y'),
        (p_verdant_ai,  e_emp9,   'Senior ML Engineer',      155.00, 80, '2024-04-01', NULL,         TRUE,  'seed_3y'),
        (p_verdant_ai,  e_emp12,  'ML Systems Engineer',     150.00, 80, '2024-09-02', NULL,         TRUE,  'seed_3y'),
        (p_globex_web,  e_design, 'Principal Designer',      140.00, 60, '2024-03-01', NULL,         TRUE,  'seed_3y'),
        (p_ns_mobile,   e_design, 'UX Lead',                 140.00, 40, '2024-06-01', '2025-12-31', FALSE, 'seed_3y'),
        (p_globex_web,  e_emp11,  'Frontend Engineer',       125.00, 80, '2024-06-10', NULL,         TRUE,  'seed_3y'),
        (p_ns_mobile,   e_emp11,  'Mobile UI Developer',     NULL,   20, '2024-06-10', '2025-12-31', FALSE, 'seed_3y'),
        (p_helio_ret,   e_emp13,  'QA Support Engineer',      68.00, 70, '2025-01-13', NULL,         TRUE,  'seed_3y'),
        (p_helio_ret,   e_emp14,  'Support Engineer',         65.00, 80, '2025-04-07', NULL,         TRUE,  'seed_3y'),
        (p_ns_ledger,   e_emp14,  'Backend Developer',       130.00, 20, '2025-06-01', NULL,         TRUE,  'seed_3y'),
        (p_int_plat,    e_emp15,  'Platform Intern',         NULL,   60, '2026-01-12', NULL,         TRUE,  'seed_3y'),
        (p_globex_web,  e_emp15,  'Junior UI Contributor',    75.00, 40, '2026-02-01', NULL,         TRUE,  'seed_3y'),
        (p_acme_legacy, e_emp16,  'Migration Engineer',      125.00, 80, '2024-01-08', '2024-12-31', FALSE, 'seed_3y'),
        (p_acme_cloud,  e_emp16,  'Backend Engineer',        125.00, 80, '2025-01-01', '2025-08-29', FALSE, 'seed_3y')
    ON CONFLICT (project_id, employee_id) DO NOTHING;

    -- -------------------------------------------------------------------------
    -- I. Timesheet Entries (3 years: 2024-01-01 .. 2026-12-04)
    --    Weekly representative entries (Mon, Wed, Fri) per allocation for fast,
    --    realistic density (~5,500+ rows across 3 years).
    -- -------------------------------------------------------------------------
    IF (SELECT count(*) FROM timesheet_entries WHERE created_by = 'seed_3y') = 0 THEN
        FOR alloc_rec IN
            SELECT
                pa.project_id,
                pa.employee_id,
                pa.allocation_percent,
                GREATEST(COALESCE(pa.start_date, DATE '2024-01-01'), e.join_date, DATE '2024-01-01') AS eff_start,
                LEAST(COALESCE(pa.end_date, DATE '2026-12-04'), COALESCE(e.exit_date, DATE '2026-12-04'), DATE '2026-12-04') AS eff_end,
                p.project_type,
                COALESCE(e.reporting_manager_id, e_mgr) AS reviewer_id
            FROM project_allocations pa
            JOIN employees e ON e.id = pa.employee_id
            JOIN projects  p ON p.id = pa.project_id
        LOOP
            CONTINUE WHEN alloc_rec.eff_start > alloc_rec.eff_end;
            v_day_hash := abs(hashtext(alloc_rec.project_id::text || alloc_rec.employee_id::text));

            -- Log entries on Mon (1), Tue (2), Thu (4) each week; scale hours by allocation %
            INSERT INTO timesheet_entries (
                employee_id, project_id, work_date, task_summary, hours, billable,
                status, reviewer_id, review_comment, reviewed_at, created_by
            )
            SELECT
                alloc_rec.employee_id,
                alloc_rec.project_id,
                gs::date,
                v_tasks[1 + ((v_day_hash + EXTRACT(DOY FROM gs)::int) % array_length(v_tasks, 1))],
                GREATEST(1.50, LEAST(8.00, ROUND((8.0 * alloc_rec.allocation_percent / 100.0)::numeric, 1))),
                (alloc_rec.project_type <> 'NON_BILLABLE'),
                CASE
                    WHEN gs::date <= DATE '2026-10-31' THEN 'APPROVED'
                    WHEN gs::date <= DATE '2026-11-30' THEN 'APPROVED'
                    WHEN EXTRACT(ISODOW FROM gs) = 1   THEN 'APPROVED'
                    WHEN EXTRACT(ISODOW FROM gs) = 2   THEN 'SUBMITTED'
                    ELSE 'DRAFT'
                END,
                CASE WHEN gs::date <= DATE '2026-11-30' OR EXTRACT(ISODOW FROM gs) = 1 THEN alloc_rec.reviewer_id ELSE NULL END,
                CASE WHEN gs::date <= DATE '2026-11-30' OR EXTRACT(ISODOW FROM gs) = 1 THEN 'Approved' ELSE NULL END,
                CASE WHEN gs::date <= DATE '2026-11-30' OR EXTRACT(ISODOW FROM gs) = 1 THEN (gs::date + 2)::timestamptz ELSE NULL END,
                'seed_3y'
            FROM generate_series(alloc_rec.eff_start, alloc_rec.eff_end, interval '1 day') gs
            WHERE EXTRACT(ISODOW FROM gs) IN (1, 2, 4)
              AND NOT EXISTS (SELECT 1 FROM holidays h WHERE h.holiday_date = gs::date)
              AND NOT EXISTS (
                  SELECT 1 FROM leave_requests lr
                  WHERE lr.employee_id = alloc_rec.employee_id
                    AND lr.status = 'APPROVED'
                    AND gs::date BETWEEN lr.start_date AND lr.end_date
              );
        END LOOP;
    END IF;

    -- -------------------------------------------------------------------------
    -- J. Monthly Invoices, Line Items & Payments (2024-01 .. 2026-10)
    --    Leaves 2026-11 APPROVED entries unbilled so Finance can test invoicing!
    -- -------------------------------------------------------------------------
    IF (SELECT count(*) FROM invoices WHERE created_by = 'seed_3y') = 0 THEN
        FOR yr IN 2024..2026 LOOP
            v_inv_seq := COALESCE((SELECT last_number FROM invoice_sequences WHERE year = yr), 0);

            FOR mo IN 1..12 LOOP
                EXIT WHEN yr = 2026 AND mo > 10; -- Leave Nov & Dec 2026 unbilled WIP

                d_start := make_date(yr, mo, 1);
                d_end   := (d_start + interval '1 month - 1 day')::date;

                FOR inv_rec IN
                    SELECT DISTINCT c.id AS client_id, c.billing_currency, c.name AS client_name
                    FROM timesheet_entries te
                    JOIN projects p ON p.id = te.project_id
                    JOIN clients  c ON c.id = p.client_id
                    WHERE te.work_date BETWEEN d_start AND d_end
                      AND te.billable = TRUE
                      AND te.status = 'APPROVED'
                      AND te.invoice_id IS NULL
                    ORDER BY c.name
                LOOP
                    v_inv_seq := v_inv_seq + 1;
                    v_inv_num := 'INV-' || yr || '-' || lpad(v_inv_seq::text, 4, '0');
                    v_issue_dt := (d_end + 1);
                    v_due_dt   := v_issue_dt + 30;

                    -- Compute subtotal from billable entries using override -> default rate precedence
                    SELECT COALESCE(SUM(
                        ROUND(te.hours * COALESCE(pa.override_hourly_rate, p.default_hourly_rate), 2)
                    ), 0)
                    INTO v_subtotal
                    FROM timesheet_entries te
                    JOIN projects p ON p.id = te.project_id
                    LEFT JOIN project_allocations pa ON pa.project_id = te.project_id AND pa.employee_id = te.employee_id
                    WHERE p.client_id = inv_rec.client_id
                      AND te.work_date BETWEEN d_start AND d_end
                      AND te.billable = TRUE
                      AND te.status = 'APPROVED'
                      AND te.invoice_id IS NULL;

                    CONTINUE WHEN v_subtotal <= 0;

                    v_tax   := ROUND(v_subtotal * 0.10, 2);
                    v_total := v_subtotal + v_tax;

                    -- Realistic aging profile across 2024-2026
                    IF yr < 2026 OR mo <= 8 THEN
                        v_inv_status := 'PAID';
                        v_paid       := v_total;
                    ELSIF mo = 9 THEN
                        IF inv_rec.client_id IN (c_globex, c_helio) THEN
                            v_inv_status := 'OVERDUE';
                            v_paid       := 0.00;
                        ELSE
                            v_inv_status := 'PARTIALLY_PAID';
                            v_paid       := ROUND(v_total * 0.50, 2);
                        END IF;
                    ELSE -- Oct 2026 (due Dec 1 / current)
                        v_inv_status := 'SENT';
                        v_paid       := 0.00;
                        v_due_dt     := DATE '2026-12-20';
                    END IF;

                    INSERT INTO invoices (
                        invoice_number, client_id, period_start, period_end, issue_date, due_date,
                        currency, subtotal, tax_rate_percent, tax_amount, total_amount, amount_paid,
                        status, notes, created_by
                    ) VALUES (
                        v_inv_num, inv_rec.client_id, d_start, d_end, v_issue_dt, v_due_dt,
                        inv_rec.billing_currency, v_subtotal, 10.00, v_tax, v_total, v_paid,
                        v_inv_status, 'Monthly professional services billing (' || to_char(d_start, 'Mon YYYY') || ')', 'seed_3y'
                    )
                    RETURNING id INTO v_inv_id;

                    -- Insert aggregated line items by (project, employee)
                    INSERT INTO invoice_line_items (
                        invoice_id, project_id, employee_id, description, hours, hourly_rate, line_total
                    )
                    SELECT
                        v_inv_id,
                        p.id,
                        e.id,
                        p.name || ' — ' || e.first_name || ' ' || e.last_name || ' (' || to_char(d_start, 'Mon YYYY') || ')',
                        SUM(te.hours),
                        COALESCE(pa.override_hourly_rate, p.default_hourly_rate),
                        ROUND(SUM(te.hours) * COALESCE(pa.override_hourly_rate, p.default_hourly_rate), 2)
                    FROM timesheet_entries te
                    JOIN projects  p ON p.id = te.project_id
                    JOIN employees e ON e.id = te.employee_id
                    LEFT JOIN project_allocations pa ON pa.project_id = te.project_id AND pa.employee_id = te.employee_id
                    WHERE p.client_id = inv_rec.client_id
                      AND te.work_date BETWEEN d_start AND d_end
                      AND te.billable = TRUE
                      AND te.status = 'APPROVED'
                      AND te.invoice_id IS NULL
                    GROUP BY p.id, p.name, e.id, e.first_name, e.last_name, pa.override_hourly_rate, p.default_hourly_rate;

                    -- Mark those timesheet entries as INVOICED
                    UPDATE timesheet_entries te
                    SET status = 'INVOICED', invoice_id = v_inv_id
                    FROM projects p
                    WHERE te.project_id = p.id
                      AND p.client_id = inv_rec.client_id
                      AND te.work_date BETWEEN d_start AND d_end
                      AND te.billable = TRUE
                      AND te.status = 'APPROVED'
                      AND te.invoice_id IS NULL;

                    -- Record payment if PAID or PARTIALLY_PAID
                    IF v_paid > 0 THEN
                        INSERT INTO invoice_payments (
                            invoice_id, payment_date, amount, payment_method, reference_number, notes, created_by
                        ) VALUES (
                            v_inv_id,
                            LEAST(v_issue_dt + 14, DATE '2026-12-01'),
                            v_paid,
                            'BANK_TRANSFER',
                            'WIRE-' || yr || lpad(mo::text, 2, '0') || '-' || lpad(v_inv_seq::text, 3, '0'),
                            CASE WHEN v_inv_status = 'PAID' THEN 'Full settlement received' ELSE 'Partial milestone payment' END,
                            'seed_3y'
                        );
                    END IF;
                END LOOP;
            END LOOP;

            INSERT INTO invoice_sequences (year, last_number)
            VALUES (yr, v_inv_seq)
            ON CONFLICT (year) DO UPDATE SET last_number = GREATEST(invoice_sequences.last_number, EXCLUDED.last_number);
        END LOOP;
    END IF;

    -- -------------------------------------------------------------------------
    -- K. Monthly Payslips (35 months: Jan 2024 .. Nov 2026)
    -- -------------------------------------------------------------------------
    FOR yr IN 2024..2026 LOOP
        FOR mo IN 1..12 LOOP
            EXIT WHEN yr = 2026 AND mo > 11;
            d_start := make_date(yr, mo, 1);

            FOR emp_rec IN
                SELECT
                    e.id AS emp_id,
                    s.currency,
                    (s.base_salary + s.housing_allowance + s.transport_allowance + s.other_allowances) AS gross_pay,
                    s.tax_deduction_percent,
                    s.other_deductions
                FROM employees e
                JOIN salary_structures s ON s.employee_id = e.id
                WHERE e.join_date <= (d_start + interval '1 month - 1 day')::date
                  AND (e.exit_date IS NULL OR e.exit_date >= d_start)
            LOOP
                v_gross   := ROUND(emp_rec.gross_pay, 2);
                v_tax_ded := ROUND(v_gross * emp_rec.tax_deduction_percent / 100.0, 2);
                v_tot_ded := v_tax_ded + emp_rec.other_deductions;
                v_net     := GREATEST(0, v_gross - v_tot_ded);

                IF yr = 2026 AND mo = 11 THEN
                    v_pay_status := 'GENERATED';
                    v_paid_at    := NULL;
                ELSE
                    v_pay_status := 'PAID';
                    v_paid_at    := (d_start + interval '1 month - 1 day')::timestamptz;
                END IF;

                INSERT INTO payslips (
                    employee_id, pay_year, pay_month, currency,
                    gross_pay, tax_deduction, other_deductions, total_deductions, net_pay,
                    status, paid_at, created_by
                ) VALUES (
                    emp_rec.emp_id, yr, mo, emp_rec.currency,
                    v_gross, v_tax_ded, emp_rec.other_deductions, v_tot_ded, v_net,
                    v_pay_status, v_paid_at, 'seed_3y'
                )
                ON CONFLICT (employee_id, pay_year, pay_month) DO NOTHING;
            END LOOP;
        END LOOP;
    END LOOP;

    -- -------------------------------------------------------------------------
    -- L. Immutable Career History (employee_job_changes across 2024-2026)
    -- -------------------------------------------------------------------------
    IF (SELECT count(*) FROM employee_job_changes WHERE created_by = 'seed_3y') = 0 THEN
        INSERT INTO employee_job_changes (
            employee_id, change_type, previous_designation_id, new_designation_id,
            previous_department_id, new_department_id, previous_base_salary, new_base_salary,
            effective_date, reason, created_by
        ) VALUES
            (e_alice,  'PROMOTION', des_swe,       des_sr_swe,    d_plat, d_plat, 7800.00,  8600.00, '2024-07-01', 'Led Acme Cloud API gateway architecture',        'seed_3y'),
            (e_alice,  'PROMOTION', des_sr_swe,    des_sr_swe,    d_plat, d_plat, 8600.00,  9200.00, '2025-10-01', 'Annual merit & technical leadership review',     'seed_3y'),
            (e_emp8,   'PROMOTION', des_sr_swe,    des_staff_swe, d_plat, d_plat, 9400.00, 10800.00, '2025-01-01', 'Promoted to Staff Architect for Northstar',      'seed_3y'),
            (e_mgr,    'PROMOTION', des_staff_swe, des_eng_mgr,   d_plat, d_eng,  9500.00, 10500.00, '2024-04-01', 'Expanded Engineering delivery leadership',       'seed_3y'),
            (e_emp9,   'PROMOTION', des_swe,       des_ml_eng,    d_plat, d_data, 8200.00,  9600.00, '2025-03-01', 'Transitioned to Senior ML Engineer on Verdant',  'seed_3y'),
            (e_emp11,  'TRANSFER',  des_swe,       des_fe_eng,    d_eng,  d_plat, 7000.00,  7600.00, '2025-06-01', 'Joined Platform Frontend guild',                 'seed_3y'),
            (e_fin,    'PROMOTION', des_fin_ctrl,  des_fin_ctrl,  d_fin,  d_fin,  8000.00,  9000.00, '2025-07-01', 'Scaled multi-currency billing & payroll ops',    'seed_3y'),
            (e_hr,     'PROMOTION', des_hr_lead,   des_hr_lead,   d_hr,   d_hr,   7800.00,  8500.00, '2025-07-01', 'Built company-wide hiring & retention program',  'seed_3y'),
            (e_emp14,  'PROMOTION', des_intern,    des_swe,       d_plat, d_plat, 4500.00,  7200.00, '2025-10-01', 'Converted to full-time Software Engineer',       'seed_3y');
    END IF;
END $$;

COMMIT;

-- Summary verification query
SELECT 'departments'          AS table_name, count(*) AS row_count FROM departments
UNION ALL SELECT 'designations',         count(*) FROM designations
UNION ALL SELECT 'users',                count(*) FROM users
UNION ALL SELECT 'employees',            count(*) FROM employees
UNION ALL SELECT 'holidays',             count(*) FROM holidays
UNION ALL SELECT 'leave_balances',       count(*) FROM leave_balances
UNION ALL SELECT 'leave_requests',       count(*) FROM leave_requests
UNION ALL SELECT 'attendance_logs',      count(*) FROM attendance_logs
UNION ALL SELECT 'clients',              count(*) FROM clients
UNION ALL SELECT 'projects',             count(*) FROM projects
UNION ALL SELECT 'project_allocations',  count(*) FROM project_allocations
UNION ALL SELECT 'timesheet_entries',    count(*) FROM timesheet_entries
UNION ALL SELECT 'invoices',             count(*) FROM invoices
UNION ALL SELECT 'invoice_line_items',   count(*) FROM invoice_line_items
UNION ALL SELECT 'invoice_payments',     count(*) FROM invoice_payments
UNION ALL SELECT 'salary_structures',    count(*) FROM salary_structures
UNION ALL SELECT 'payslips',             count(*) FROM payslips
UNION ALL SELECT 'employee_job_changes', count(*) FROM employee_job_changes
ORDER BY table_name;
