SET @add_avatar := (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE users ADD COLUMN avatar VARCHAR(32) NOT NULL DEFAULT '''' AFTER display_name',
    'DO 0')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'avatar'
);
PREPARE statement FROM @add_avatar;
EXECUTE statement;
DEALLOCATE PREPARE statement;
