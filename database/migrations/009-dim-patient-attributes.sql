USE watermeter;

DROP PROCEDURE IF EXISTS wm_009_dim_patient_attributes;

DELIMITER $$
CREATE PROCEDURE wm_009_dim_patient_attributes()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'dim_patient'
      AND COLUMN_NAME = 'ga_group'
  ) THEN
    ALTER TABLE dim_patient
      ADD COLUMN gender VARCHAR(16) NOT NULL DEFAULT '',

      ADD COLUMN ga_week_birth DECIMAL(8,3) NULL,
      ADD COLUMN ga_group VARCHAR(24) NOT NULL DEFAULT '',

      ADD COLUMN preterm TINYINT(1) NULL,

      ADD COLUMN birth_weight_g INT UNSIGNED NULL,
      ADD COLUMN bw_group VARCHAR(16) NOT NULL DEFAULT '',
      ADD COLUMN bw_source VARCHAR(16) NOT NULL DEFAULT 'none',
      ADD COLUMN first_weight_g DECIMAL(12,4) NULL,
      ADD COLUMN first_weight_dol INT NULL,

      ADD COLUMN first_year SMALLINT UNSIGNED NULL,
      ADD COLUMN first_dol INT NULL,
      ADD COLUMN last_dol INT NULL,
      ADD COLUMN span_days INT NULL,
      ADD COLUMN records INT UNSIGNED NOT NULL DEFAULT 0,

      ADD COLUMN built_at TIMESTAMP NULL,

      ADD KEY idx_dim_patient_ga_group (ga_group),
      ADD KEY idx_dim_patient_bw_group (bw_group),
      ADD KEY idx_dim_patient_preterm (preterm),
      ADD KEY idx_dim_patient_first_year (first_year);
  END IF;
END$$
DELIMITER ;

CALL wm_009_dim_patient_attributes();
DROP PROCEDURE wm_009_dim_patient_attributes;
