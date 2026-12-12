CREATE DATABASE IF NOT EXISTS watermeter
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE watermeter;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(128) NULL,
  avatar VARCHAR(32) NOT NULL DEFAULT '',
  role ENUM('admin', 'read_write', 'read_only') NOT NULL DEFAULT 'read_write',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_avatars (
  user_id BIGINT UNSIGNED NOT NULL,
  mime_type VARCHAR(32) NOT NULL,
  bytes MEDIUMBLOB NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_user_avatars_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patients (
  pkey VARCHAR(64) NOT NULL,
  archived TINYINT(1) NOT NULL DEFAULT 0,
  active TINYINT(1) NULL,
  bedno VARCHAR(64) NULL,
  birthdate VARCHAR(32) NULL,
  delete_date VARCHAR(32) NULL,
  ga_day VARCHAR(32) NULL,
  ga_week VARCHAR(32) NULL,
  gender VARCHAR(32) NULL,
  birth_weight VARCHAR(64) NULL,
  birth_weight_unknown TINYINT(1) NOT NULL DEFAULT 0,
  hisid VARCHAR(64) NULL,
  last_update VARCHAR(32) NULL,
  name VARCHAR(255) NULL,
  update_by VARCHAR(128) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 0,
  active_hisid VARCHAR(64)
    GENERATED ALWAYS AS (IF(archived = 0 AND hisid <> '', hisid, NULL)) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (pkey),
  UNIQUE KEY uq_patients_active_hisid (active_hisid),
  KEY idx_patients_archived_bedno (archived, bedno),
  KEY idx_patients_archived_delete_date (archived, delete_date),
  KEY idx_patients_active (active),
  KEY idx_patients_hisid (hisid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS watermeter_records (
  dkey VARCHAR(64) NOT NULL,
  pkey VARCHAR(64) NOT NULL,
  active TINYINT(1) NULL,
  bw VARCHAR(64) NULL,
  bw_measure VARCHAR(64) NULL,
  date_value VARCHAR(32) NULL,
  dex VARCHAR(64) NULL,
  last_update VARCHAR(32) NULL,
  note TEXT NULL,
  update_by VARCHAR(128) NULL,
  pn JSON NULL,
  wm JSON NULL,
  version INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (dkey),
  KEY idx_watermeter_records_pkey (pkey),
  KEY idx_watermeter_records_date (date_value),
  CONSTRAINT fk_watermeter_records_patient
    FOREIGN KEY (pkey) REFERENCES patients (pkey)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS calculator_drafts (
  id VARCHAR(64) NOT NULL,
  hisid VARCHAR(64) NOT NULL DEFAULT '',
  payload JSON NOT NULL,
  created_by VARCHAR(128) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_calculator_drafts_hisid (hisid, expires_at),
  KEY idx_calculator_drafts_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
