-- Gather migration 003
-- Creates shareable invitation records. The fk_invitee_identity name is intentional.

CREATE TABLE IF NOT EXISTS invitations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id BIGINT UNSIGNED NOT NULL,
  intended_identity_id BIGINT UNSIGNED NULL,
  recipient_email VARCHAR(255) NULL,
  recipient_phone VARCHAR(30) NULL,
  token_hash CHAR(64) NOT NULL,
  status ENUM('pending','accepted','declined','revoked','expired') NOT NULL DEFAULT 'pending',
  expires_at TIMESTAMP NOT NULL,
  accepted_at TIMESTAMP NULL,
  revoked_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_invitation_token (token_hash),
  KEY idx_invitations_event (event_id),
  KEY idx_invitations_identity (intended_identity_id),
  KEY idx_invitations_email (recipient_email),
  CONSTRAINT fk_invitations_event FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT fk_invitee_identity FOREIGN KEY (intended_identity_id) REFERENCES identities(id)
) ENGINE=InnoDB;
