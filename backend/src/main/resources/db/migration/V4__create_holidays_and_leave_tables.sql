-- V4: Holidays, leave types, versioned leave balance ledger, and leave requests

CREATE TABLE holidays (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    holiday_date     DATE         NOT NULL UNIQUE,
    name             VARCHAR(120) NOT NULL,
    optional_holiday BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by       VARCHAR(100),
    updated_by       VARCHAR(100)
);

CREATE TRIGGER trg_holidays_updated_at
    BEFORE UPDATE ON holidays
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE leave_types (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code                      VARCHAR(30)   NOT NULL UNIQUE,
    name                      VARCHAR(80)   NOT NULL,
    default_annual_allocation NUMERIC(5, 2) NOT NULL DEFAULT 0,
    paid                      BOOLEAN       NOT NULL DEFAULT TRUE,
    active                    BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at                TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_by                VARCHAR(100),
    updated_by                VARCHAR(100)
);

CREATE TRIGGER trg_leave_types_updated_at
    BEFORE UPDATE ON leave_types
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

INSERT INTO leave_types (code, name, default_annual_allocation, paid, created_by) VALUES
    ('ANNUAL', 'Annual Leave',  18.00, TRUE,  'system'),
    ('SICK',   'Sick Leave',    10.00, TRUE,  'system'),
    ('CASUAL', 'Casual Leave',   6.00, TRUE,  'system'),
    ('UNPAID', 'Unpaid Leave',   0.00, FALSE, 'system');

CREATE TABLE leave_balances (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id    UUID          NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    leave_type_id  UUID          NOT NULL REFERENCES leave_types (id) ON DELETE RESTRICT,
    year           INT           NOT NULL,
    allocated_days NUMERIC(5, 2) NOT NULL DEFAULT 0,
    used_days      NUMERIC(5, 2) NOT NULL DEFAULT 0,
    pending_days   NUMERIC(5, 2) NOT NULL DEFAULT 0,
    version        BIGINT        NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_by     VARCHAR(100),
    updated_by     VARCHAR(100),
    CONSTRAINT uq_leave_balances_emp_type_year UNIQUE (employee_id, leave_type_id, year)
);

CREATE INDEX idx_leave_balances_employee_year ON leave_balances (employee_id, year);

CREATE TRIGGER trg_leave_balances_updated_at
    BEFORE UPDATE ON leave_balances
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE leave_requests (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id    UUID          NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    leave_type_id  UUID          NOT NULL REFERENCES leave_types (id) ON DELETE RESTRICT,
    start_date     DATE          NOT NULL,
    end_date       DATE          NOT NULL,
    total_days     NUMERIC(5, 2) NOT NULL,
    reason         VARCHAR(500),
    status         VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    reviewer_id    UUID REFERENCES employees (id) ON DELETE SET NULL,
    review_comment VARCHAR(500),
    reviewed_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_by     VARCHAR(100),
    updated_by     VARCHAR(100),
    CONSTRAINT chk_leave_requests_dates CHECK (end_date >= start_date)
);

CREATE INDEX idx_leave_requests_employee_status ON leave_requests (employee_id, status);
CREATE INDEX idx_leave_requests_date_range ON leave_requests (start_date, end_date);

CREATE TRIGGER trg_leave_requests_updated_at
    BEFORE UPDATE ON leave_requests
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
