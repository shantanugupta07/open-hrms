-- V7: Project employee allocations (rate cards) and timesheet entries

CREATE TABLE project_allocations (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id           UUID          NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    employee_id          UUID          NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    role_on_project      VARCHAR(80),
    override_hourly_rate NUMERIC(10, 2),
    allocation_percent   INT           NOT NULL DEFAULT 100,
    start_date           DATE,
    end_date             DATE,
    active               BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_by           VARCHAR(100),
    updated_by           VARCHAR(100),
    CONSTRAINT uq_project_allocations_proj_emp UNIQUE (project_id, employee_id)
);

CREATE INDEX idx_project_allocations_project_id ON project_allocations (project_id);
CREATE INDEX idx_project_allocations_employee_id ON project_allocations (employee_id);

CREATE TRIGGER trg_project_allocations_updated_at
    BEFORE UPDATE ON project_allocations
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE timesheet_entries (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id    UUID          NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    project_id     UUID          NOT NULL REFERENCES projects (id) ON DELETE RESTRICT,
    work_date      DATE          NOT NULL,
    task_summary   VARCHAR(500)  NOT NULL,
    hours          NUMERIC(5, 2) NOT NULL,
    billable       BOOLEAN       NOT NULL DEFAULT TRUE,
    status         VARCHAR(20)   NOT NULL DEFAULT 'DRAFT',
    reviewer_id    UUID REFERENCES employees (id) ON DELETE SET NULL,
    review_comment VARCHAR(500),
    reviewed_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_by     VARCHAR(100),
    updated_by     VARCHAR(100),
    CONSTRAINT chk_timesheet_hours_positive CHECK (hours > 0 AND hours <= 24)
);

CREATE INDEX idx_timesheet_entries_emp_date ON timesheet_entries (employee_id, work_date);
CREATE INDEX idx_timesheet_entries_proj_status ON timesheet_entries (project_id, status);
CREATE INDEX idx_timesheet_entries_status_billable ON timesheet_entries (status, billable);

CREATE TRIGGER trg_timesheet_entries_updated_at
    BEFORE UPDATE ON timesheet_entries
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
