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
