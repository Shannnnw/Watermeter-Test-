SET @add_min := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE formula_nutrients ADD COLUMN value_min DECIMAL(12,4) NULL AFTER value',
  'DO 0') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'formula_nutrients' AND COLUMN_NAME = 'value_min');
PREPARE s FROM @add_min; EXECUTE s; DEALLOCATE PREPARE s;

SET @add_max := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE formula_nutrients ADD COLUMN value_max DECIMAL(12,4) NULL AFTER value_min',
  'DO 0') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'formula_nutrients' AND COLUMN_NAME = 'value_max');
PREPARE s FROM @add_max; EXECUTE s; DEALLOCATE PREPARE s;


INSERT INTO nutrients (nutrient_key, name_en, name_zh, unit, category, display_order) VALUES
  ('la_percent_fat','Linoleic acid (C18:2 n-6)','亞麻油酸','% of fat','fat_detail',141),
  ('ala_percent_fat','alpha-Linolenic acid (C18:3 n-3)','次亞麻油酸','% of fat','fat_detail',151),
  ('ara_percent_fat','Arachidonic acid (C20:4 n-6)','花生四烯酸','% of fat','fat_detail',161),
  ('epa_percent_fat','Eicosapentaenoic acid (C20:5 n-3)','二十碳五烯酸','% of fat','fat_detail',165),
  ('dha_percent_fat','Docosahexaenoic acid (C22:6 n-3)','二十二碳六烯酸','% of fat','fat_detail',171)
ON DUPLICATE KEY UPDATE name_en=VALUES(name_en), name_zh=VALUES(name_zh),
  unit=VALUES(unit), category=VALUES(category), display_order=VALUES(display_order);


INSERT INTO formula_products (product_key, label, product_type, in_use, verified, source_note, source_url) VALUES
  ('bm_colostrum','BM(colostrum)','human_milk',1,1,'Human milk composition reference, Colostrum (range of means/medians)',''),
  ('bm_7_28d','BM(7-28d)','human_milk',1,1,'Human milk composition reference, 7-28 days postnatal (range of means/medians)',''),
  ('bm_over_28d','BM(>28d)','human_milk',1,1,'Human milk composition reference, >28 days postnatal (range of means/medians)','')
ON DUPLICATE KEY UPDATE label=VALUES(label), in_use=VALUES(in_use),
  verified=VALUES(verified), source_note=VALUES(source_note);


UPDATE formula_products SET in_use = 0,
  source_note = 'MILQ study (superseded 2026-08-26 by the three-stage reference)'
WHERE product_key IN ('bm_early', 'bm_mature');


INSERT INTO formula_nutrients (product_key, nutrient_key, basis, value, value_min, value_max, qualifier) VALUES
  ('bm_colostrum','energy_kcal','per_100ml',57.5,50,65,'exact'),
  ('bm_colostrum','protein','per_100ml',2.4,1.8,3.0,'exact'),
  ('bm_colostrum','lactose','per_100ml',5.55,5.1,6.0,'exact'),
  ('bm_colostrum','fat','per_100ml',2.4,2.2,2.6,'exact'),
  ('bm_colostrum','la_percent_fat','per_100ml',15.0,NULL,NULL,'exact'),
  ('bm_colostrum','ala_percent_fat','per_100ml',0.89,NULL,NULL,'exact'),
  ('bm_colostrum','ara_percent_fat','per_100ml',0.79,NULL,NULL,'exact'),
  ('bm_colostrum','epa_percent_fat','per_100ml',0.08,NULL,NULL,'exact'),
  ('bm_colostrum','dha_percent_fat','per_100ml',0.57,NULL,NULL,'exact'),
  ('bm_colostrum','sodium','per_100ml',47.5,40,55,'exact'),
  ('bm_colostrum','potassium','per_100ml',65,NULL,NULL,'exact'),
  ('bm_colostrum','chloride','per_100ml',92.5,75,110,'exact'),
  ('bm_colostrum','calcium','per_100ml',27.5,25,30,'exact'),
  ('bm_colostrum','phosphorus','per_100ml',11.0,10,12,'exact'),
  ('bm_colostrum','magnesium','per_100ml',3.1,2.8,3.4,'exact'),
  ('bm_colostrum','zinc','per_100ml',0.375,0.25,0.5,'exact'),
  ('bm_colostrum','copper','per_100ml',50,NULL,NULL,'exact'),
  ('bm_colostrum','vitamin_a','per_100ml',135,NULL,NULL,'exact'),
  ('bm_colostrum','vitamin_e','per_100ml',2.4,NULL,NULL,'exact'),
  ('bm_colostrum','choline','per_100ml',5.6,4.2,7.0,'exact'),
  ('bm_7_28d','energy_kcal','per_100ml',70.0,65,75,'exact'),
  ('bm_7_28d','protein','per_100ml',1.35,1.2,1.5,'exact'),
  ('bm_7_28d','lactose','per_100ml',6.2,5.7,6.7,'exact'),
  ('bm_7_28d','fat','per_100ml',3.25,3.0,3.5,'exact'),
  ('bm_7_28d','la_percent_fat','per_100ml',12.5,NULL,NULL,'exact'),
  ('bm_7_28d','ala_percent_fat','per_100ml',0.86,NULL,NULL,'exact'),
  ('bm_7_28d','ara_percent_fat','per_100ml',0.61,NULL,NULL,'exact'),
  ('bm_7_28d','epa_percent_fat','per_100ml',0.13,NULL,NULL,'exact'),
  ('bm_7_28d','dha_percent_fat','per_100ml',0.57,NULL,NULL,'exact'),
  ('bm_7_28d','sodium','per_100ml',22.5,20,25,'exact'),
  ('bm_7_28d','potassium','per_100ml',50.0,45,55,'exact'),
  ('bm_7_28d','chloride','per_100ml',50.0,35,65,'exact'),
  ('bm_7_28d','calcium','per_100ml',27.5,25,30,'exact'),
  ('bm_7_28d','phosphorus','per_100ml',15.0,13,17,'exact'),
  ('bm_7_28d','magnesium','per_100ml',3.0,2.8,3.2,'exact'),
  ('bm_7_28d','zinc','per_100ml',0.335,0.2,0.47,'exact'),
  ('bm_7_28d','copper','per_100ml',42.5,40,45,'exact'),
  ('bm_7_28d','vitamin_a','per_100ml',240,NULL,NULL,'exact'),
  ('bm_7_28d','vitamin_e','per_100ml',1.2,NULL,NULL,'exact'),
  ('bm_7_28d','vitamin_b1','per_100ml',25,NULL,NULL,'exact'),
  ('bm_7_28d','vitamin_b12','per_100ml',0.1,NULL,NULL,'exact'),
  ('bm_over_28d','energy_kcal','per_100ml',67.0,66,68,'exact'),
  ('bm_over_28d','protein','per_100ml',1.05,0.9,1.2,'exact'),
  ('bm_over_28d','lactose','per_100ml',6.3,5.8,6.8,'exact'),
  ('bm_over_28d','fat','per_100ml',3.55,3.4,3.7,'exact'),
  ('bm_over_28d','la_percent_fat','per_100ml',13.3,NULL,NULL,'exact'),
  ('bm_over_28d','ala_percent_fat','per_100ml',0.99,NULL,NULL,'exact'),
  ('bm_over_28d','ara_percent_fat','per_100ml',0.53,NULL,NULL,'exact'),
  ('bm_over_28d','epa_percent_fat','per_100ml',0.12,NULL,NULL,'exact'),
  ('bm_over_28d','dha_percent_fat','per_100ml',0.4,NULL,NULL,'exact'),
  ('bm_over_28d','sodium','per_100ml',19.0,18,20,'exact'),
  ('bm_over_28d','potassium','per_100ml',50.0,45,55,'exact'),
  ('bm_over_28d','chloride','per_100ml',42.5,35,50,'exact'),
  ('bm_over_28d','calcium','per_100ml',27.5,25,30,'exact'),
  ('bm_over_28d','phosphorus','per_100ml',14.0,12,16,'exact'),
  ('bm_over_28d','magnesium','per_100ml',3.1,NULL,NULL,'exact'),
  ('bm_over_28d','iron','per_100ml',0.03,0.02,0.04,'exact'),
  ('bm_over_28d','zinc','per_100ml',0.275,0.15,0.4,'exact'),
  ('bm_over_28d','copper','per_100ml',31.0,22,40,'exact'),
  ('bm_over_28d','selenium','per_100ml',1.5,1.2,1.8,'exact'),
  ('bm_over_28d','manganese','per_100ml',0.4,NULL,NULL,'exact'),
  ('bm_over_28d','iodine','per_100ml',7.5,5,10,'exact'),
  ('bm_over_28d','molybdenum','per_100ml',0.25,NULL,NULL,'exact'),
  ('bm_over_28d','vitamin_a','per_100ml',38.0,23,53,'exact'),
  ('bm_over_28d','vitamin_d','per_100ml',0.1125,0.025,0.2,'exact'),
  ('bm_over_28d','vitamin_e','per_100ml',0.405,0.32,0.49,'exact'),
  ('bm_over_28d','vitamin_k','per_100ml',0.225,0.2,0.25,'exact'),
  ('bm_over_28d','vitamin_c','per_100ml',6.0,3.0,9.0,'exact'),
  ('bm_over_28d','vitamin_b1','per_100ml',14.0,7.0,21,'exact'),
  ('bm_over_28d','vitamin_b2','per_100ml',45.0,30,60,'exact'),
  ('bm_over_28d','vitamin_b6','per_100ml',19.5,13,26,'exact'),
  ('bm_over_28d','niacin','per_100ml',0.225,0.18,0.27,'exact'),
  ('bm_over_28d','pantothenic_acid','per_100ml',0.25,NULL,NULL,'exact'),
  ('bm_over_28d','biotin','per_100ml',0.5,NULL,NULL,'exact'),
  ('bm_over_28d','folate','per_100ml',5.85,3.2,8.5,'exact'),
  ('bm_over_28d','vitamin_b12','per_100ml',0.075,0.03,0.12,'exact'),
  ('bm_over_28d','carnitine','per_100ml',0.85,0.6,1.1,'exact'),
  ('bm_over_28d','choline','per_100ml',15.5,14,17,'exact')
ON DUPLICATE KEY UPDATE value=VALUES(value), value_min=VALUES(value_min),
  value_max=VALUES(value_max), qualifier=VALUES(qualifier);
