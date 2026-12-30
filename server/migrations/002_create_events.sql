-- Gather migration 002
-- Creates events and event staff.

CREATE TABLE IF NOT EXISTS events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_identity_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  visibility ENUM('public','private') NOT NULL DEFAULT 'public',
  event_type ENUM('physical','virtual','hybrid') NOT NULL DEFAULT 'physical',
  location VARCHAR(255) NULL,
  meeting_url VARCHAR(500) NULL,
  starts_at TIMESTAMP NOT NULL,
  ends_at TIMESTAMP NOT NULL,
  capacity INT UNSIGNED NOT NULL,
  status ENUM('draft','scheduled','ongoing','completed','cancelled','deleted') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_events_owner (owner_identity_id),
  KEY idx_events_status (status),
  KEY idx_events_start (starts_at),
  KEY idx_events_visibility_status (visibility,status),
  CONSTRAINT chk_events_capacity CHECK (capacity > 0),
  CONSTRAINT chk_events_dates CHECK (ends_at > starts_at),
  CONSTRAINT fk_events_owner FOREIGN KEY (owner_identity_id) REFERENCES identities(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_staff (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id BIGINT UNSIGNED NOT NULL,
  identity_id BIGINT UNSIGNED NOT NULL,
  staff_role ENUM('co-host','moderator') NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_event_staff (event_id,identity_id),
  KEY idx_event_staff_identity (identity_id),
  CONSTRAINT fk_event_staff_event FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT fk_event_staff_identity FOREIGN KEY (identity_id) REFERENCES identities(id)
) ENGINE=InnoDB;
