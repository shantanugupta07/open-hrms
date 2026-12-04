-- V10: User display picture (avatar) storage columns

ALTER TABLE users
    ADD COLUMN avatar_data         BYTEA,
    ADD COLUMN avatar_content_type VARCHAR(60),
    ADD COLUMN avatar_updated_at   TIMESTAMPTZ;
