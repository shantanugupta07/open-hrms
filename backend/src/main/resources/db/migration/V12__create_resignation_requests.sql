-- V12: Employee resignation 2-stage workflow (Manager -> HR) & user deactivation reason

ALTER TABLE users
    ADD COLUMN deactivation_reason VARCHAR(60);

-- Backfill deactivation_reason for any already-resigned employees
UPDATE users
SET deactivation_reason = 'RESIGNED'
WHERE id IN (
    SELECT user_id FROM employees
    WHERE employment_status = 'RESIGNED' AND user_id IS NOT NULL
)
  AND active = FALSE;

CREATE TABLE resignation_requests (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id                 UUID          NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    requested_last_working_date DATE          NOT NULL,
    final_last_working_date     DATE,
    reason                      VARCHAR(1000) NOT NULL,
    status                      VARCHAR(30)   NOT NULL DEFAULT 'PENDING_MANAGER',
    manager_reviewer_id         UUID REFERENCES employees (id) ON DELETE SET NULL,
    manager_comment             VARCHAR(500),
    manager_reviewed_at         TIMESTAMPTZ,
    hr_reviewer_id              UUID REFERENCES employees (id) ON DELETE SET NULL,
    hr_comment                  VARCHAR(500),
    hr_reviewed_at              TIMESTAMPTZ,
    created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_by                  VARCHAR(100),
    updated_by                  VARCHAR(100)
);

CREATE INDEX idx_resignation_requests_emp_status
    ON resignation_requests (employee_id, status);

CREATE INDEX idx_resignation_requests_status_created
    ON resignation_requests (status, created_at DESC);

CREATE TRIGGER trg_resignation_requests_updated_at
    BEFORE UPDATE ON resignation_requests
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
