-- V5: Daily employee attendance logs and manager/HR regularization

CREATE TABLE attendance_logs (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id    UUID        NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    work_date      DATE        NOT NULL,
    check_in_at    TIMESTAMPTZ,
    check_out_at   TIMESTAMPTZ,
    work_minutes   INT,
    status         VARCHAR(30) NOT NULL DEFAULT 'PRESENT',
    notes          VARCHAR(500),
    regularized_by UUID REFERENCES employees (id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by     VARCHAR(100),
    updated_by     VARCHAR(100),
    CONSTRAINT uq_attendance_logs_emp_date UNIQUE (employee_id, work_date)
);

CREATE INDEX idx_attendance_logs_emp_date_desc ON attendance_logs (employee_id, work_date DESC);

CREATE TRIGGER trg_attendance_logs_updated_at
    BEFORE UPDATE ON attendance_logs
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
