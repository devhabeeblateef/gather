-- Gather migration 004
-- Creates one participation record per identity and event, including waitlist state.

CREATE TABLE IF NOT EXISTS participations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id BIGINT UNSIGNED NOT NULL,
  identity_id BIGINT UNSIGNED NOT NULL,
  status ENUM('confirmed','waitlisted','left','removed') NOT NULL,
  waitlist_position INT UNSIGNED NULL,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  left_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_event_participation (event_id,identity_id),
  KEY idx_participation_event_status (event_id,status),
  KEY idx_participation_identity (identity_id),
  CONSTRAINT fk_participations_event FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT fk_participations_identity FOREIGN KEY (identity_id) REFERENCES identities(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS participation_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  participation_id BIGINT UNSIGNED NOT NULL,
  display_name VARCHAR(100) NULL,
  occupation VARCHAR(150) NULL,
  bio TEXT NULL,
  location VARCHAR(150) NULL,
  avatar_url VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_participation_profile (participation_id),
  CONSTRAINT fk_participation_profiles_participation FOREIGN KEY (participation_id) REFERENCES participations(id)
) ENGINE=InnoDB;
