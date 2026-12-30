-- Gather migration 005
-- Creates event-visible skills and social links with override support.

CREATE TABLE IF NOT EXISTS skills (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_skill_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS profile_skills (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  profile_id BIGINT UNSIGNED NOT NULL,
  skill_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_profile_skill (profile_id,skill_id),
  KEY idx_profile_skills_skill (skill_id),
  CONSTRAINT fk_profile_skills_profile FOREIGN KEY (profile_id) REFERENCES profiles(id),
  CONSTRAINT fk_profile_skills_skill FOREIGN KEY (skill_id) REFERENCES skills(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS participation_skills (
  participation_id BIGINT UNSIGNED NOT NULL,
  skill_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (participation_id,skill_id),
  KEY idx_participation_skills_skill (skill_id),
  CONSTRAINT fk_participation_skills_participation FOREIGN KEY (participation_id) REFERENCES participations(id),
  CONSTRAINT fk_participation_skills_skill FOREIGN KEY (skill_id) REFERENCES skills(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS participation_skill_overrides (
  participation_id BIGINT UNSIGNED NOT NULL,
  profile_skill_id BIGINT UNSIGNED NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (participation_id,profile_skill_id),
  CONSTRAINT fk_skill_overrides_participation FOREIGN KEY (participation_id) REFERENCES participations(id),
  CONSTRAINT fk_skill_overrides_profile_skill FOREIGN KEY (profile_skill_id) REFERENCES profile_skills(id)
) ENGINE=InnoDB;
