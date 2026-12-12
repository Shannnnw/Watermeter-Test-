USE watermeter;

CREATE TABLE IF NOT EXISTS dim_patient (
  pid BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pkey VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pid),
  UNIQUE KEY uq_dim_patient_pkey (pkey),
  CONSTRAINT fk_dim_patient_patient
    FOREIGN KEY (pkey) REFERENCES patients (pkey)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS record_facts (
  dkey VARCHAR(64) NOT NULL,
  pid BIGINT UNSIGNED NOT NULL,

  `year` SMALLINT UNSIGNED NULL,
  ga_week_birth DECIMAL(8,3) NULL,
  birth_weight_g INT UNSIGNED NULL,
  gender VARCHAR(16) NOT NULL DEFAULT '',
  day_of_life INT NULL,
  cga_week DECIMAL(10,4) NULL,

  bw_g DECIMAL(12,4) NULL,
  kcal_ent DECIMAL(12,4) NULL,
  kcal_par DECIMAL(12,4) NULL,
  kcal_total DECIMAL(12,4) NULL,
  pro_ent DECIMAL(12,4) NULL,
  pro_par DECIMAL(12,4) NULL,
  pro_total DECIMAL(12,4) NULL,
  fluid_par DECIMAL(12,4) NULL,
  pn_volume DECIMAL(12,4) NULL,
  gir DECIMAL(12,4) NULL,
  osm DECIMAL(12,4) NULL,
  te_per_kg DECIMAL(12,4) NULL,
  na_per_kg DECIMAL(12,4) NULL,

  lipid_recorded TINYINT(1) NOT NULL DEFAULT 0,
  feed_matched TINYINT(1) NOT NULL DEFAULT 0,
  aa_source VARCHAR(32) NOT NULL DEFAULT '',

  nutrition_version VARCHAR(48) NOT NULL DEFAULT '',
  built_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (dkey),
  KEY idx_record_facts_pid (pid),
  KEY idx_record_facts_day_of_life (day_of_life),
  KEY idx_record_facts_year (`year`),
  CONSTRAINT fk_record_facts_pid
    FOREIGN KEY (pid) REFERENCES dim_patient (pid)
    ON DELETE CASCADE,
  CONSTRAINT fk_record_facts_record
    FOREIGN KEY (dkey) REFERENCES watermeter_records (dkey)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
