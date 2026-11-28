ALTER TABLE app_user ADD COLUMN phone VARCHAR(32) NULL AFTER email;

CREATE INDEX ix_group_invitation_expiry ON group_invitation(expires_at);
