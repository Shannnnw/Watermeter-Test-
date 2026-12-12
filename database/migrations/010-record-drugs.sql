USE watermeter;

CREATE TABLE IF NOT EXISTS record_drugs (
  dkey VARCHAR(64) NOT NULL,
  pid BIGINT UNSIGNED NOT NULL,
  drug_key VARCHAR(48) NOT NULL,
  route VARCHAR(16) NOT NULL,
  match_kind VARCHAR(16) NOT NULL DEFAULT 'none',
  raw_item VARCHAR(255) NOT NULL DEFAULT '',

  PRIMARY KEY (dkey, route, drug_key),
  KEY idx_record_drugs_drug (drug_key),
  KEY idx_record_drugs_pid (pid, drug_key),
  CONSTRAINT fk_record_drugs_pid
    FOREIGN KEY (pid) REFERENCES dim_patient (pid)
    ON DELETE CASCADE,
  CONSTRAINT fk_record_drugs_record
    FOREIGN KEY (dkey) REFERENCES watermeter_records (dkey)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
