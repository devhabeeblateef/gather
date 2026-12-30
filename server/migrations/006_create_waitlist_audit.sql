-- Gather migration 006
-- Creates waitlist offers and audit logging.

CREATE TABLE IF NOT EXISTS waitlist_offers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  participation_id BIGINT UNSIGNED NOT NULL,
  status ENUM('pending','accepted','declined','expired','cancelled') NOT NULL DEFAULT 'pending',
  offered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  responded_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_waitlist_participation (participation_id),
  KEY idx_waitlist_status_expiry (status,expires_at),
  CONSTRAINT fk_waitlist_offers_participation FOREIGN KEY (participation_id) REFERENCES participations(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_check_ins (
  participation_id BIGINT UNSIGNED NOT NULL,
  checked_in_by BIGINT UNSIGNED NULL,
  checked_in_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (participation_id),
  KEY idx_check_ins_checked_by (checked_in_by),
  CONSTRAINT fk_check_ins_participation FOREIGN KEY (participation_id) REFERENCES participations(id),
  CONSTRAINT fk_check_ins_identity FOREIGN KEY (checked_in_by) REFERENCES identities(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  identity_id BIGINT UNSIGNED NULL,
  event_id BIGINT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  details JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_identity (identity_id),
  KEY idx_audit_event (event_id),
  KEY idx_audit_action (action),
  KEY idx_audit_created (created_at),
  CONSTRAINT fk_audit_identity FOREIGN KEY (identity_id) REFERENCES identities(id),
  CONSTRAINT fk_audit_event FOREIGN KEY (event_id) REFERENCES events(id)
) ENGINE=InnoDB;
