SELECT hisid, COUNT(*) AS rows_with_same_hisid,
       GROUP_CONCAT(CONCAT(pkey, ' ', COALESCE(name, ''), '@', COALESCE(bedno, '')) SEPARATOR ' | ') AS conflicts
  FROM patients
 WHERE archived = 0 AND hisid IS NOT NULL AND hisid <> ''
 GROUP BY hisid
HAVING COUNT(*) > 1;

ALTER TABLE patients
  ADD COLUMN active_hisid VARCHAR(64)
    GENERATED ALWAYS AS (IF(archived = 0 AND hisid <> '', hisid, NULL)) STORED,
  ADD UNIQUE KEY uq_patients_active_hisid (active_hisid),
  ADD KEY idx_patients_archived_delete_date (archived, delete_date);

