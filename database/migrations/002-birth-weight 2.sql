SET @add_birth_weight := (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE patients ADD COLUMN birth_weight VARCHAR(64) NULL AFTER gender',
    'DO 0')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'patients'
    AND COLUMN_NAME = 'birth_weight'
);
PREPARE statement FROM @add_birth_weight;
EXECUTE statement;
DEALLOCATE PREPARE statement;

SET @add_unknown_flag := (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE patients ADD COLUMN birth_weight_unknown TINYINT(1) NOT NULL DEFAULT 0 AFTER birth_weight',
    'DO 0')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'patients'
    AND COLUMN_NAME = 'birth_weight_unknown'
);
PREPARE statement FROM @add_unknown_flag;
EXECUTE statement;
DEALLOCATE PREPARE statement;
