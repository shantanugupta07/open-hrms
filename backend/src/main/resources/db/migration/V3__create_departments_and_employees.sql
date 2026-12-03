-- V3: Departments, designations, and employee core with reporting manager hierarchy

CREATE TABLE departments (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code                 VARCHAR(30)  NOT NULL UNIQUE,
    name                 VARCHAR(120) NOT NULL,
    cost_center          VARCHAR(50),
    parent_department_id UUID REFERENCES departments (id) ON DELETE SET NULL,
    active               BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by           VARCHAR(100),
    updated_by           VARCHAR(100)
);

CREATE INDEX idx_departments_parent_id ON departments (parent_department_id);

CREATE TRIGGER trg_departments_updated_at
    BEFORE UPDATE ON departments
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE designations (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title         VARCHAR(120) NOT NULL,
    level         VARCHAR(40),
    department_id UUID REFERENCES departments (id) ON DELETE SET NULL,
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by    VARCHAR(100),
    updated_by    VARCHAR(100)
);

CREATE INDEX idx_designations_department_id ON designations (department_id);

CREATE TRIGGER trg_designations_updated_at
    BEFORE UPDATE ON designations
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE employees (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_code        VARCHAR(30)  NOT NULL UNIQUE,
    user_id              UUID         UNIQUE REFERENCES users (id) ON DELETE SET NULL,
    first_name           VARCHAR(80)  NOT NULL,
    last_name            VARCHAR(80)  NOT NULL,
    work_email           VARCHAR(150) NOT NULL UNIQUE,
    phone                VARCHAR(40),
    department_id        UUID REFERENCES departments (id) ON DELETE SET NULL,
    designation_id       UUID REFERENCES designations (id) ON DELETE SET NULL,
    reporting_manager_id UUID REFERENCES employees (id) ON DELETE SET NULL,
    employment_type      VARCHAR(30)  NOT NULL DEFAULT 'FULL_TIME',
    employment_status    VARCHAR(30)  NOT NULL DEFAULT 'ACTIVE',
    join_date            DATE         NOT NULL,
    exit_date            DATE,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by           VARCHAR(100),
    updated_by           VARCHAR(100)
);

CREATE INDEX idx_employees_department_id ON employees (department_id);
CREATE INDEX idx_employees_designation_id ON employees (designation_id);
CREATE INDEX idx_employees_reporting_manager_id ON employees (reporting_manager_id);

CREATE TRIGGER trg_employees_updated_at
    BEFORE UPDATE ON employees
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
