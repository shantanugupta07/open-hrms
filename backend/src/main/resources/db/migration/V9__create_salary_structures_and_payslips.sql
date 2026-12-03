-- V9: v2 Payroll extension — salary structures and monthly batch payslips

CREATE TABLE salary_structures (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id           UUID           NOT NULL UNIQUE REFERENCES employees (id) ON DELETE CASCADE,
    currency              VARCHAR(10)    NOT NULL DEFAULT 'USD',
    base_salary           NUMERIC(12, 2) NOT NULL,
    housing_allowance     NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    transport_allowance   NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    other_allowances      NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    tax_deduction_percent NUMERIC(5, 2)  NOT NULL DEFAULT 0.00,
    other_deductions      NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    effective_from        DATE           NOT NULL,
    active                BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by            VARCHAR(100),
    updated_by            VARCHAR(100)
);

CREATE TRIGGER trg_salary_structures_updated_at
    BEFORE UPDATE ON salary_structures
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE payslips (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id      UUID           NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    pay_year         INT            NOT NULL,
    pay_month        INT            NOT NULL CHECK (pay_month BETWEEN 1 AND 12),
    currency         VARCHAR(10)    NOT NULL DEFAULT 'USD',
    gross_pay        NUMERIC(12, 2) NOT NULL,
    tax_deduction    NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    other_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    net_pay          NUMERIC(12, 2) NOT NULL,
    status           VARCHAR(20)    NOT NULL DEFAULT 'GENERATED',
    paid_at          TIMESTAMPTZ,
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by       VARCHAR(100),
    updated_by       VARCHAR(100),
    CONSTRAINT uq_payslips_emp_period UNIQUE (employee_id, pay_year, pay_month)
);

CREATE INDEX idx_payslips_period ON payslips (pay_year, pay_month);

CREATE TRIGGER trg_payslips_updated_at
    BEFORE UPDATE ON payslips
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
