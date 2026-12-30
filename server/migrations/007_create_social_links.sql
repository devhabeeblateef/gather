-- Gather migration 007
-- Creates global and event-specific social links with hide overrides.

CREATE TABLE IF NOT EXISTS profile_social_links (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  profile_id BIGINT UNSIGNED NOT NULL,
  platform VARCHAR(50) NOT NULL,
  url VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_profile_social_links_profile (profile_id),
  CONSTRAINT fk_profile_social_links_profile FOREIGN KEY (profile_id) REFERENCES profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS participation_social_links (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  participation_id BIGINT UNSIGNED NOT NULL,
  platform VARCHAR(50) NOT NULL,
  url VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_participation_social_links (participation_id),
  CONSTRAINT fk_participation_social_links_participation FOREIGN KEY (participation_id) REFERENCES participations(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS participation_social_link_overrides (
  participation_id BIGINT UNSIGNED NOT NULL,
  profile_social_link_id BIGINT UNSIGNED NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (participation_id,profile_social_link_id),
  CONSTRAINT fk_social_overrides_participation FOREIGN KEY (participation_id) REFERENCES participations(id),
  CONSTRAINT fk_social_overrides_profile_link FOREIGN KEY (profile_social_link_id) REFERENCES profile_social_links(id)
) ENGINE=InnoDB;
