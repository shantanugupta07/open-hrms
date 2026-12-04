-- V11: Immutable employee promotion, demotion, and transfer history

CREATE TABLE employee_job_changes (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id             UUID        NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    change_type             VARCHAR(20) NOT NULL,
    previous_designation_id UUID REFERENCES designations (id) ON DELETE SET NULL,
    new_designation_id      UUID REFERENCES designations (id) ON DELETE SET NULL,
    previous_department_id  UUID REFERENCES departments (id) ON DELETE SET NULL,
    new_department_id       UUID REFERENCES departments (id) ON DELETE SET NULL,
    previous_base_salary    NUMERIC(12, 2),
    new_base_salary         NUMERIC(12, 2),
    effective_date          DATE        NOT NULL,
    reason                  VARCHAR(500),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by              VARCHAR(100),
    updated_by              VARCHAR(100)
);

CREATE INDEX idx_employee_job_changes_emp_date
    ON employee_job_changes (employee_id, effective_date DESC, created_at DESC);

CREATE TRIGGER trg_employee_job_changes_updated_at
    BEFORE UPDATE ON employee_job_changes
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
