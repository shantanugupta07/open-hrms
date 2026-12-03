-- V8: Invoices, sequential invoice numbering, line items, payments, and timesheet invoice link

CREATE TABLE invoice_sequences (
    year        INT PRIMARY KEY,
    last_number INT NOT NULL DEFAULT 0
);

CREATE TABLE invoices (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number   VARCHAR(30)    NOT NULL UNIQUE,
    client_id        UUID           NOT NULL REFERENCES clients (id) ON DELETE RESTRICT,
    period_start     DATE           NOT NULL,
    period_end       DATE           NOT NULL,
    issue_date       DATE           NOT NULL,
    due_date         DATE           NOT NULL,
    currency         VARCHAR(10)    NOT NULL DEFAULT 'USD',
    subtotal         NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    tax_rate_percent NUMERIC(5, 2)  NOT NULL DEFAULT 0.00,
    tax_amount       NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_amount     NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    amount_paid      NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    status           VARCHAR(20)    NOT NULL DEFAULT 'DRAFT',
    notes            VARCHAR(500),
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by       VARCHAR(100),
    updated_by       VARCHAR(100)
);

CREATE INDEX idx_invoices_client_status ON invoices (client_id, status);
CREATE INDEX idx_invoices_status_due_date ON invoices (status, due_date);

CREATE TRIGGER trg_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE invoice_line_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id  UUID           NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
    project_id  UUID           NOT NULL REFERENCES projects (id) ON DELETE RESTRICT,
    employee_id UUID           NOT NULL REFERENCES employees (id) ON DELETE RESTRICT,
    description VARCHAR(300)   NOT NULL,
    hours       NUMERIC(8, 2)  NOT NULL,
    hourly_rate NUMERIC(10, 2) NOT NULL,
    line_total  NUMERIC(12, 2) NOT NULL,
    created_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoice_line_items_invoice_id ON invoice_line_items (invoice_id);

CREATE TABLE invoice_payments (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id       UUID           NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
    payment_date     DATE           NOT NULL,
    amount           NUMERIC(12, 2) NOT NULL,
    payment_method   VARCHAR(40)    NOT NULL DEFAULT 'BANK_TRANSFER',
    reference_number VARCHAR(100),
    notes            VARCHAR(500),
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by       VARCHAR(100),
    updated_by       VARCHAR(100),
    CONSTRAINT chk_invoice_payments_amount_positive CHECK (amount > 0)
);

CREATE INDEX idx_invoice_payments_invoice_id ON invoice_payments (invoice_id);

CREATE TRIGGER trg_invoice_payments_updated_at
    BEFORE UPDATE ON invoice_payments
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

ALTER TABLE timesheet_entries
    ADD COLUMN invoice_id UUID REFERENCES invoices (id) ON DELETE SET NULL;

CREATE INDEX idx_timesheet_entries_invoice_id ON timesheet_entries (invoice_id);
