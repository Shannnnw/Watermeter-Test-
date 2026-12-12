UPDATE users a
SET a.email = SUBSTRING(a.email, 1, CHAR_LENGTH(a.email) - CHAR_LENGTH('@gmail.com'))
WHERE a.email LIKE '%@gmail.com'
  AND NOT EXISTS (
    SELECT 1 FROM (SELECT email FROM users) b
    WHERE b.email = SUBSTRING(a.email, 1, CHAR_LENGTH(a.email) - CHAR_LENGTH('@gmail.com'))
  );

SELECT id, email, role, active
FROM users
WHERE email LIKE '%@gmail.com';

SELECT id, email, role, active FROM users ORDER BY id;
