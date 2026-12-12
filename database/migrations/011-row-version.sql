SET @add_patient_version := (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE patients ADD COLUMN version INT UNSIGNED NOT NULL DEFAULT 0 AFTER update_by',
    'DO 0')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'patients'
    AND COLUMN_NAME = 'version'
);
PREPARE statement FROM @add_patient_version;
EXECUTE statement;
DEALLOCATE PREPARE statement;

SET @add_record_version := (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE watermeter_records ADD COLUMN version INT UNSIGNED NOT NULL DEFAULT 0 AFTER wm',
    'DO 0')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'watermeter_records'
    AND COLUMN_NAME = 'version'
);
PREPARE statement FROM @add_record_version;
EXECUTE statement;
DEALLOCATE PREPARE statement;
