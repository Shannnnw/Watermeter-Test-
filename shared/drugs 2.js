'use strict'

const DRUG_CLASSES = [
  { key: 'antibiotic', label: '抗生素' },
  { key: 'antifungal', label: '抗黴菌' },
  { key: 'antiviral', label: '抗病毒' },
  { key: 'sedative', label: '鎮靜止痛' },
  { key: 'cardiovascular', label: '心血管' },
  { key: 'diuretic', label: '利尿劑' },
  { key: 'respiratory', label: '呼吸' },
  { key: 'gi', label: '腸胃' },
  { key: 'probiotic', label: '益生菌' },
  { key: 'supplement', label: '營養補充' },
  { key: 'blood', label: '血品' },
  { key: 'neuro', label: '神經' },
  { key: 'endocrine', label: '內分泌／類固醇' },
  { key: 'fluid', label: '輸液與管路' },
  { key: 'other', label: '其他' }
]

const DRUGS = [
  { key: 'ampicillin', label: 'Ampicillin', drugClass: 'antibiotic', verified: true, aliases: ['ampi', 'amp', 'ampicilin', 'ampiciilin', 'ampiciliin', 'ampicillin3', 'ampicillinn', 'ampicilllin', 'ampicliin', 'ampicllin'] },
  { key: 'cefotaxime', label: 'Cefotaxime(Claforan)', drugClass: 'antibiotic', verified: true, aliases: ['claforan', 'clafo', 'cefotaxime', 'calforan', 'calforan 3 4 3 8?', 'claf', 'clafloran', 'clafor', 'clafor 3 3 3 7?', 'clafora', 'claforam 不用水', 'claforan5 26 5 28?', 'clarofan'] },
  { key: 'gentamicin', label: 'Gentamicin', drugClass: 'antibiotic', verified: true, aliases: ['genta', 'gentamycin', 'gen', 'gentamicinqd', 'gentamin qon'] },
  { key: 'teicoplanin', label: 'Teicoplanin', drugClass: 'antibiotic', verified: true, aliases: ['teico', 'targocid', 'teic', 'teichoplanin', 'teicoplan', 'ticeo', 'tieocplanin'] },
  { key: 'vancomycin', label: 'Vancomycin', drugClass: 'antibiotic', verified: true, aliases: ['vanco', 'vanco.', 'vamcomycin', 'vamcomycin 12 4 x5days?', 'vancymycin'] },
  { key: 'meropenem', label: 'Meropenem(Mepem)', drugClass: 'antibiotic', verified: true, aliases: ['mepem', 'mero', 'meronem', 'menpem', 'meorpenem', 'mep', 'mepam q8h 每次1.5', 'mepe', 'merepenem', 'meripenem', 'meropenam', 'meropene', 'meropenemq8h', 'meropenum', 'meropnem'] },
  { key: 'piperacillin_tazobactam', label: 'Tazocin', drugClass: 'antibiotic', verified: true, aliases: ['tazocin', 'tazo', 'piperacillin', 'tazoin'] },
  { key: 'ceftazidime', label: 'Ceftazidime(Fortum)', drugClass: 'antibiotic', verified: true, aliases: ['fortum', 'ceftazidime', 'ceftazidim', 'cefta', 'ceftadine', 'ceftazicime', 'ceftazidine', 'ceftizidime', 'fotum'] },
  { key: 'cefepime', label: 'Cefepime(Maxipime)', drugClass: 'antibiotic', verified: true, aliases: ['maxipime', 'cefepim', 'cefepine', 'cefipime', 'cepfepime'] },
  { key: 'azithromycin', label: 'Azithromycin(Zithromax)', drugClass: 'antibiotic', verified: true, aliases: ['zithromax', 'azithro', 'azithromicin', 'zithormax', 'zuthormax'] },
  { key: 'metronidazole', label: 'Metronidazole', drugClass: 'antibiotic', verified: true, aliases: ['flagyl', 'metronidazol', 'metro', 'metronidazoleq8h', 'sabs'] },
  { key: 'linezolid', label: 'Linezolid(Zyvox)', drugClass: 'antibiotic', verified: true, aliases: ['zyvox'] },
  { key: 'levofloxacin', label: 'Levofloxacin(Cravit)', drugClass: 'antibiotic', verified: true, aliases: ['cravit', 'levofloxacin'] },
  { key: 'cefazolin', label: 'Cefazolin', drugClass: 'antibiotic', aliases: ['cefa', 'kefzol', 'cefazoline'] },
  { key: 'cefuroxime', label: 'Cefuroxime', drugClass: 'antibiotic', aliases: ['zinacef', 'curoxime'] },
  { key: 'ampicillin_sulbactam', label: 'Unasyn', drugClass: 'antibiotic', aliases: ['unasyn', 'unasynq6h'] },
  { key: 'cotrimoxazole', label: 'TMP-SMX(Sevatrim)', drugClass: 'antibiotic', aliases: ['sevatrim', 'sulfacotrim', 'baktar', 'tmp smx', 'bactrim', 'sevatrium'] },
  { key: 'oxacillin', label: 'Oxacillin', drugClass: 'antibiotic', aliases: ['oxa'] },
  { key: 'penicillin', label: 'Penicillin G', drugClass: 'antibiotic', aliases: ['pcn', 'penicillin g'] },
  { key: 'colistin', label: 'Colistin', drugClass: 'antibiotic', aliases: ['colomycin'] },
  { key: 'tigecycline', label: 'Tigecycline(Tygacil)', drugClass: 'antibiotic', aliases: ['tygacil', 'tige', 'tigercycline'] },
  { key: 'ertapenem', label: 'Ertapenem(Invanz)', drugClass: 'antibiotic', aliases: ['invanz', 'ert', 'erta', 'ertapenm'] },
  { key: 'ceftazidime_avibactam', label: 'Zavicefta', drugClass: 'antibiotic', aliases: ['zevicefta', 'zavicefta'] },
  { key: 'ciprofloxacin', label: 'Ciprofloxacin', drugClass: 'antibiotic', aliases: ['cipro', 'ciproxin'] },
  { key: 'erythromycin', label: 'Erythromycin', drugClass: 'antibiotic', aliases: ['erythromicin', 'ilosone'] },
  { key: 'amoxicillin', label: 'Amoxicillin', drugClass: 'antibiotic', verified: true, aliases: [] },
  { key: 'augmentin', label: 'Augmentin', drugClass: 'antibiotic', verified: true, aliases: ['augmentin'] },
  { key: 'brosym', label: 'Brosym', drugClass: 'antibiotic', verified: true, aliases: ['brosym', 'brosymq12h', 'brosyn'] },
  { key: 'cefixime', label: 'Cefixime', drugClass: 'antibiotic', verified: true, aliases: ['cefixime', 'oral cefixime'] },
  { key: 'cefmetazole', label: 'Cefmetazole', drugClass: 'antibiotic', verified: true, aliases: ['cefmatzole', 'cefmetazole'] },
  { key: 'ceftaroline', label: 'Ceftaroline', drugClass: 'antibiotic', verified: true, aliases: ['ceftaraline'] },
  { key: 'ceftriaxone', label: 'Ceftriaxone', drugClass: 'antibiotic', verified: true, aliases: ['ceftriaxone', 'ceftriaxone 6 27 7 4?'] },
  { key: 'cephalexin', label: 'Cephalexin', drugClass: 'antibiotic', verified: true, aliases: ['cephelexin 10mg kg day'] },
  { key: 'cephalexin_ulexin', label: 'Cephalexin(Ulexin)', drugClass: 'antibiotic', verified: true, aliases: ['ulexin', 'ulexin 10mg kg day', 'ulexin hs for ppx'] },
  { key: 'chloramphenicol_eye_drops', label: 'Chloramphenicol eye drops', drugClass: 'antibiotic', verified: true, aliases: ['cm eyedrops'] },
  { key: 'clavulanate', label: 'Clavulanate', drugClass: 'antibiotic', verified: true, aliases: [] },
  { key: 'daptomycin', label: 'Daptomycin', drugClass: 'antibiotic', verified: true, aliases: ['daptomycin'] },
  { key: 'minocycline', label: 'Minocycline', drugClass: 'antibiotic', verified: true, aliases: ['minocycline'] },
  { key: 'neomycin', label: 'Neomycin', drugClass: 'antibiotic', verified: true, aliases: ['neomycin t'] },
  { key: 'rifampicin', label: 'Rifampicin', drugClass: 'antibiotic', verified: true, aliases: ['rifampicin'] },
  { key: 'sulfamethoxazole', label: 'Sulfamethoxazole', drugClass: 'antibiotic', verified: true, aliases: ['smx'] },
  { key: 'tetracycline', label: 'Tetracycline', drugClass: 'antibiotic', verified: true, aliases: ['tetracycline'] },

  { key: 'fluconazole', label: 'Fluconazole', drugClass: 'antifungal', verified: true, aliases: ['diflucan', 'fluco', 'fluconazol', 'fluconaziole', 'fluconazle biw', 'fluconazole*7d', 'fluconazoleq7pm'] },
  { key: 'micafungin', label: 'Micafungin(Mycamine)', drugClass: 'antifungal', verified: true, aliases: ['mica', 'mycamine'] },
  { key: 'anidulafungin', label: 'Anidulafungin(Eraxis)', drugClass: 'antifungal', aliases: ['eraxis', 'anidula', 'anidulfungin'] },
  { key: 'amphotericin_b', label: 'Amphotericin B', drugClass: 'antifungal', aliases: ['ampho b', 'amphotericin', 'ambisome', 'ambisone', 'ampho', 'amphob'] },
  { key: 'voriconazole', label: 'Voriconazole(Vfend)', drugClass: 'antifungal', aliases: ['vfend', 'voriconazle'] },
  { key: 'nystatin', label: 'Nystatin', drugClass: 'antifungal', aliases: ['mycostatin'] },
  { key: 'caspofungin', label: 'Caspofungin(Cancidas)', drugClass: 'antifungal', aliases: ['cancidas', 'caspo'] },
  { key: 'amphotericin_b_liposomal', label: 'Amphotericin B, Lipo-Ampho', drugClass: 'antifungal', verified: true, aliases: ['lipo ampho'] },
  { key: 'fungizone', label: 'Fungizone', drugClass: 'antifungal', verified: true, aliases: ['fungizone day2', 'fungizone day3'] },
  { key: 'ganciclovir', label: 'Ganciclovir', drugClass: 'antiviral', verified: true, aliases: ['cymevene', 'gcv', 'gancyclovir', 'ganclovir'] },
  { key: 'acyclovir', label: 'Acyclovir', drugClass: 'antiviral', aliases: ['zovirax', 'acyclo'] },
  { key: 'valganciclovir', label: 'Valganciclovir(Valcyte)', drugClass: 'antiviral', aliases: ['valcyte'] },
  { key: 'entecavir', label: 'Entecavir', drugClass: 'antiviral', verified: true, aliases: [] },
  { key: 'foscarnet', label: 'Foscarnet', drugClass: 'antiviral', verified: true, aliases: ['foscarnet'] },
  { key: 'rapiacta', label: 'Rapiacta', drugClass: 'antiviral', verified: true, aliases: ['rapiacta'] },
  { key: 'remdesivir', label: 'Remdesivir', drugClass: 'antiviral', verified: true, aliases: ['remdesivir'] },

  { key: 'fentanyl', label: 'Fentanyl', drugClass: 'sedative', aliases: ['fenta', 'fantanyl', 'fenanyl', 'fentabyl', 'fentaly', 'fentamy', 'fentamyl', 'fentan', 'fentanly', 'fentany', 'fentanyk', 'fentanyl*1', 'fentayl', 'fentnayl', 'fentynal', 'fetanyl', 'fetanyl+h'] },
  { key: 'midazolam', label: 'Midazolam(Dormicum)', drugClass: 'sedative', aliases: ['dormicum', 'dormi', 'dormcium', 'dormicum*1', 'dormicume', 'dormicun', 'dromicum'] },
  { key: 'morphine', label: 'Morphine', drugClass: 'sedative', aliases: ['mor'] },
  { key: 'chloral_hydrate', label: 'Chloral Hydrate', drugClass: 'sedative', verified: true, aliases: ['chloral'] },
  { key: 'cisatracurium', label: 'Cisatracurium(Nimbex)', drugClass: 'sedative', aliases: ['nimbex', 'cisatracurium', 'citracurium', 'nimdex'] },
  { key: 'acetaminophen', label: 'Acetaminophen(Scanol)', drugClass: 'sedative', verified: true, aliases: ['scanol', 'paramol', 'panadol', 'acetaminophen', 'depyretin'] },
  { key: 'acetaminophen_antiphen', label: 'Acetaminophen(Antiphen)', drugClass: 'sedative', verified: true, aliases: ['anti phen', 'antiphen', 'antiphen 1.5cc q6hprn', 'antiphen 3.5cc q6hprn', 'antiphen 3cc q6hprn'] },
  { key: 'ketamine', label: 'Ketamine', drugClass: 'sedative', verified: true, aliases: ['ketamine'] },
  { key: 'lidocaine', label: 'Lidocaine', drugClass: 'sedative', verified: true, aliases: ['lidocaine'] },
  { key: 'propacetamol', label: 'Propacetamol', drugClass: 'sedative', verified: true, aliases: ['propacetamol', 'propacetamol x4 =16'] },
  { key: 'propacetamol_acetamol', label: 'Propacetamol(Acetamol)', drugClass: 'sedative', verified: true, aliases: ['acetamol', 'acetemol'] },
  { key: 'propofol', label: 'Propofol', drugClass: 'sedative', verified: true, aliases: ['propofol'] },
  { key: 'tramadol', label: 'Tramadol', drugClass: 'sedative', verified: true, aliases: ['tramadol q6hv'] },

  { key: 'dopamine', label: 'Dopamine', drugClass: 'cardiovascular', aliases: ['dopa', 'dopamin', 'doapmine', 'dopam', 'dopamiine', 'dopamine1=20', 'dopamine1md=10mcg', 'dopammin', 'dopemine', 'gipamin', 'gipamine'] },
  { key: 'dobutamine', label: 'Dobutamine', drugClass: 'cardiovascular', aliases: ['dobu', 'dobutrex'] },
  { key: 'milrinone', label: 'Milrinone(Primacor)', drugClass: 'cardiovascular', aliases: ['primacor', 'milrinone', 'milirin', 'primaco', 'primacort', 'prmacor'] },
  { key: 'epinephrine', label: 'Epinephrine', drugClass: 'cardiovascular', aliases: ['epi', 'bosmin', 'adrenaline', 'epinephine', 'epinephrin', 'epineprine', 'epinerphine'] },
  { key: 'norepinephrine_levophed', label: 'Norepinephrine(Levophed)', drugClass: 'cardiovascular', aliases: ['levophed', 'levopahd'] },
  { key: 'norepinephrine', label: 'Norepinephrine', drugClass: 'cardiovascular', aliases: ['norepinephrine'] },
  { key: 'nicardipine', label: 'Nicardipine(Perdipine)', drugClass: 'cardiovascular', aliases: ['perdipine', 'nicardipine', 'peridipime', 'predipine'] },
  { key: 'alprostadil', label: 'Alprostadil, PGE1', drugClass: 'cardiovascular', aliases: ['alprostadil', 'alprostadi', 'peg1'] },
  { key: 'pge1', label: 'PGE1', drugClass: 'cardiovascular', aliases: ['pge1', 'prostin'] },
  { key: 'captopril', label: 'Captopril', drugClass: 'cardiovascular', aliases: ['capoten'] },
  { key: 'digoxin', label: 'Digoxin', drugClass: 'cardiovascular', aliases: ['lanoxin', 'digo'] },
  { key: 'amiodarone', label: 'Amiodarone(Cordarone)', drugClass: 'cardiovascular', aliases: ['cordarone', 'amidarone', 'amiodarone*1'] },
  { key: 'propranolol_inderal', label: 'Propranolol(Inderal)', drugClass: 'cardiovascular', aliases: ['inderal'] },
  { key: 'propranolol', label: 'Propranolol', drugClass: 'cardiovascular', aliases: ['propronolol', 'propanolol'] },
  { key: 'ibuprofen_pda', label: 'Ibuprofen(Pedea)', drugClass: 'cardiovascular', aliases: ['ibuprofen', 'pedea', 'brufen', 'peadia', 'pedia'] },
  { key: 'indomethacin', label: 'Indomethacin', drugClass: 'cardiovascular', aliases: ['indocid', 'indometacin'] },
  { key: 'sildenafil', label: 'Sildenafil', drugClass: 'cardiovascular', aliases: ['silnafil'] },
  { key: 'sildenafil_revatio', label: 'Sildenafil(Revatio)', drugClass: 'cardiovascular', aliases: ['revatio'] },
  { key: 'sildenafil_viagra', label: 'Sildenafil(Viagra威而鋼)', drugClass: 'cardiovascular', aliases: ['威而鋼', 'viagra', '威而鋼 sildenafil'] },
  { key: 'treprostinil', label: 'Treprostinil(Remodulin)', drugClass: 'cardiovascular', aliases: ['remodulin'] },
  { key: 'nitroglycerin', label: 'Nitroglycerin, NTG', drugClass: 'cardiovascular', aliases: ['ntg', 'nitroglycerin'] },
  { key: 'aspirin', label: 'Aspirin', drugClass: 'cardiovascular', aliases: ['asa', 'bokey'] },
  { key: 'acebutolol_acetanol', label: 'Acebutolol(Acetanol)', drugClass: 'cardiovascular', verified: true, aliases: ['acetanol'] },
  { key: 'adenosine', label: 'Adenosine', drugClass: 'cardiovascular', verified: true, aliases: ['adenosine*3'] },
  { key: 'amlodipine_norvasc', label: 'Amlodipine(Norvasc)', drugClass: 'cardiovascular', verified: true, aliases: ['norvasc'] },
  { key: 'carvedilol', label: 'Carvedilol', drugClass: 'cardiovascular', verified: true, aliases: ['carvedilol', 'carvedilol 6.25mg t', 'carvedilol 6.25mg t 0.018t q12he', 'carvedilol 6.25mg t 0.03t q12he', 'carvedilol 6.25mg t 0.05t q12he', 'carvedilol 6.25mg t 0.06t q12he', 'carvedilol 6.25mg t 0.1t q12he'] },
  { key: 'carvedilol_dilatrend', label: 'Carvedilol(Dilatrend)', drugClass: 'cardiovascular', verified: true, aliases: ['dilatrend'] },
  { key: 'labetalol', label: 'Labetalol', drugClass: 'cardiovascular', verified: true, aliases: ['labetolol'] },
  { key: 'levosimendan_simdax', label: 'Levosimendan(Simdax)', drugClass: 'cardiovascular', verified: true, aliases: ['simdax', 'simdex'] },
  { key: 'nifedipine', label: 'Nifedipine', drugClass: 'cardiovascular', verified: true, aliases: ['nefedipine'] },
  { key: 'prostaglandin_e', label: 'Prostaglandin E', drugClass: 'cardiovascular', verified: true, aliases: ['pge'] },
  { key: 'vasopressin', label: 'Vasopressin', drugClass: 'cardiovascular', verified: true, aliases: ['vasopressin'] },

  { key: 'furosemide', label: 'Furosemide', drugClass: 'diuretic', verified: true, aliases: ['furosemide', 'furo'] },
  { key: 'bumetanide', label: 'Bumetanide(Burinex)', drugClass: 'diuretic', aliases: ['burinex', 'bumetanide', 'burimex', 'burnix'] },
  { key: 'spironolactone', label: 'Spironolactone(Aldactone)', drugClass: 'diuretic', aliases: ['aldactone', 'spiro'] },
  { key: 'thiazide', label: 'Thiazide', drugClass: 'diuretic', verified: true, aliases: [] },
  { key: 'acetazolamide', label: 'Acetazolamide(Diamox)', drugClass: 'diuretic', aliases: ['diamox'] },
  { key: 'mannitol', label: 'Mannitol', drugClass: 'diuretic', verified: true, aliases: ['maanitol', 'mannitolq6h'] },
  { key: 'bumetanide_busix', label: 'Bumetanide(Busix)', drugClass: 'diuretic', verified: true, aliases: ['busix'] },
  { key: 'furosemide_lasix', label: 'Furosemide(Lasix)', drugClass: 'diuretic', verified: true, aliases: ['lasix', 'laisx', 'lasix1md=1mg kg hr'] },
  { key: 'furosemide_fumide', label: 'Furosemide(Fumide)', drugClass: 'diuretic', verified: true, aliases: ['Fumide'] },

  { key: 'caffeine', label: 'Caffeine citrate', drugClass: 'respiratory', verified: true, aliases: ['caffine', 'caffein', 'caffiene', 'cafcit'] },
  { key: 'aminophylline', label: 'Aminophylline', drugClass: 'respiratory', aliases: ['amino', 'aminophyllin'] },
  { key: 'theophylline', label: 'Theophylline', drugClass: 'respiratory', verified: true, aliases: ['theo', 'theophilline', 'theophtlline'] },
  { key: 'salbutamol', label: 'Salbutamol(Ventolin)', drugClass: 'respiratory', verified: true, aliases: ['ventolin', 'salbutamol', 'ventolin*2'] },
  { key: 'procaterol', label: 'Procaterol(Meptin)', drugClass: 'respiratory', verified: true, aliases: ['meptin'] },
  { key: 'budesonide', label: 'Budesonide(Pulmicort)', drugClass: 'respiratory', verified: true, aliases: ['pulmicort', 'budesonide', 'pilmacort', 'pulmacort'] },
  { key: 'ipratropium_salbutamol', label: 'Combivent', drugClass: 'respiratory', aliases: ['combivent'] },
  { key: 'acetylcysteine', label: 'N-Acetylcysteine(Mucomyst)', drugClass: 'respiratory', verified: true, aliases: ['muco', 'mucomyst', 'acetylcysteine', 'mucosolvan', 'actein', 'nac'] },
  { key: 'surfactant', label: 'Surfactant(Curosurf)', drugClass: 'respiratory', aliases: ['curosurf', 'survanta'] },
  { key: 'carbocysteine', label: 'Carbocysteine', drugClass: 'respiratory', verified: true, aliases: ['carbocisteine', 'carbocystein'] },
  { key: 'theophylline_ventol', label: 'Theophylline(Ventol)', drugClass: 'respiratory', verified: true, aliases: ['vento', 'vento0.5cc', 'vento0.6cc', 'vento0.8cc', 'ventol'] },

  { key: 'domperidone', label: 'Domperidone', drugClass: 'gi', verified: true, aliases: ['domp', 'motilium', 'dmp', 'dmp1', 'domeperidone', 'domepridone', 'domperidoen', 'domperidome'] },
  { key: 'esomeprazole', label: 'PPI, Esomeprazole(Nexium)', drugClass: 'gi', verified: true, aliases: ['nexium', 'esomeprazole'] },
  { key: 'pantoprazole', label: 'PPI, Pantoprazole(Pantoloc)', drugClass: 'gi', verified: true, aliases: ['pantoloc', 'pantolac', 'pantoprazole', 'pantaloc', 'pantolc', 'pantoloc*3d', 'pnatoloc'] },
  { key: 'ppi', label: 'PPI', drugClass: 'gi', verified: true, aliases: [] },
  { key: 'famotidine', label: 'Famotidine', drugClass: 'gi', verified: true, aliases: ['famo', 'gaster'] },
  { key: 'ursodeoxycholic', label: 'Ursodeoxycholic acid(Urso)', drugClass: 'gi', verified: true, aliases: ['urso', 'ursodiol', 'udca', 'ursolic'] },
  { key: 'racecadotril', label: 'Racecadotril(Hidrasec)', drugClass: 'gi', verified: true, aliases: ['hidrasec', 'hidrasac', 'hidrac', 'hydrasac'] },
  { key: 'metoclopramide', label: 'Metoclopramide(Primperan)', drugClass: 'gi', aliases: ['primperan'] },
  { key: 'diosmectite', label: 'Smecta', drugClass: 'gi', aliases: ['smecta'] },
  { key: 'glycerin', label: 'Glycerol', drugClass: 'gi', verified: true, aliases: ['glycerol', 'glycerin ball', 'gly ball', 'glyceral'] },
  { key: 'lactulose', label: 'Lactulose', drugClass: 'gi', aliases: ['duphalac'] },
  { key: 'lansoprazole', label: 'PPI, Lansoprazole(Takepron)', drugClass: 'gi', aliases: ['takepron', 'lanzoprazole'] },
  { key: 'simethicone', label: 'Simethicone', drugClass: 'gi', aliases: ['air x', 'airx'] },
  { key: 'buscopan', label: 'Buscopan', drugClass: 'gi', verified: true, aliases: ['buscopan 0.2# qnoon 用三天'] },
  { key: 'cholestyramine', label: 'Cholestyramine', drugClass: 'gi', verified: true, aliases: ['cholesty'] },
  { key: 'dimethicone_gasmin', label: 'Dimethicone(Gasmin)', drugClass: 'gi', verified: true, aliases: ['gasmin', 'gasmine 0.1 tab tid&hs'] },
  { key: 'dimethicone_kascoal', label: 'Dimethicone(Kascoal)', drugClass: 'gi', verified: true, aliases: ['kascoal'] },
  { key: 'enema', label: 'Enema', drugClass: 'gi', verified: true, aliases: ['enema qdprn'] },
  { key: 'granisetron_kytril', label: 'Granisetron(Kytril)', drugClass: 'gi', verified: true, aliases: ['kytril'] },
  { key: 'granisetron_setron', label: 'Granisetron(Setron)', drugClass: 'gi', verified: true, aliases: ['setron'] },
  { key: 'misoprostol_cytotec', label: 'Misoprostol(Cytotec)', drugClass: 'gi', verified: true, aliases: ['cytotec'] },
  { key: 'sennoside', label: 'Sennoside', drugClass: 'gi', verified: true, aliases: ['sennoside'] },
  { key: 'silymarin', label: 'Silymarin', drugClass: 'gi', verified: true, aliases: ['silymarin'] },

  { key: 'infloran', label: 'Infloran', drugClass: 'probiotic', verified: true, aliases: ['inforan', 'infloan', 'inflora', 'infloran??'] },
  { key: 'biogaia', label: 'BioGaia(寶乖亞)', drugClass: 'probiotic', verified: true, aliases: ['寶乖亞', 'bio gaia', 'biogia', 'baogaia', '寳乖亞', '寶乖雅'] },
  { key: 'bacide', label: 'Bacide', drugClass: 'probiotic', aliases: [] },
  { key: 'miyarisan', label: 'Miyarisan(妙利散)', drugClass: 'probiotic', verified: true, aliases: ['妙利散', 'miya', 'miyarism'] },
  { key: 'probiotics', label: 'Probiotics', drugClass: 'probiotic', verified: true, aliases: ['益生菌'] },

  { key: 'iron', label: 'Ferrum', drugClass: 'supplement', verified: true, aliases: ['ferrum', 'fe', '鐵劑', 'ferrous', 'iron', 'fe0.1cc', '鐵'] },
  { key: 'iron_xintieduo', label: 'Ferrum(新鐵多)', drugClass: 'supplement', verified: true, aliases: ['新鐵多'] },
  { key: 'vitamin_d', label: 'Vitamin D', drugClass: 'supplement', verified: true, aliases: ['vit d', 'vitd', 'vitd3', 'vit d3', 'vitamin d3', 'liquid d', 'd3','vit. d', 'vitamine d'] },
  { key: 'vitd3_youbaodi', label: 'VitD3(優寶滴)', drugClass: 'supplement', verified: true, aliases: ['優寶滴', '優寶滴d3', '優寶滴 d3'] },
  { key: 'multivitamin', label: 'Polyvitamin', drugClass: 'supplement', verified: true, aliases: ['polyvitamin', 'polyvitamine', 'poly vit', 'polyvit', 'baby vit', 'babyvit', 'babyvitamin', 'baby vitamin', 'multivitamin', 'mvi', 'ployvitamin', 'poly vitamin', 'poly vitamine', 'polyvitaamine', 'vit bck'] },
  { key: 'calcium', label: 'Calcium', drugClass: 'supplement', verified: true, aliases: ['calcium', 'ca supplement', 'cal'] },
  { key: 'calcium_all_right', label: 'Calcium(All-Right Calcium)', drugClass: 'supplement', verified: true, aliases: ['all right calcium', 'all right cal', 'all right ca','all right cal.susp'] },
  { key: 'polyvitamin_baoyier', label: 'Polyvitamin(寶益兒)', drugClass: 'supplement', verified: true, aliases: ['寶益兒', '寳益兒'] },
  { key: 'carnitine', label: 'Carnitine', drugClass: 'supplement', verified: true, aliases: ['l carnitine', 'levocarnitine', 'carnitor', 'carnitene', 'cartinine'] },
  { key: 'zinc_yimiaoer', label: 'Zinc(益妙兒)', drugClass: 'supplement', verified: true, aliases: ['益妙兒'] },
  { key: 'zinc', label: 'Zinc', drugClass: 'supplement', verified: true, aliases: ['zn'] },
  { key: 'thiamine', label: 'Vitamin B1, Thiamine', drugClass: 'supplement', aliases: ['vitamin b1', 'vit b1', 'b1'] },
  { key: 'cyanocobalamin', label: 'Vitamin B12', drugClass: 'supplement', aliases: ['vitamin b12', 'vit b12', 'b12'] },
  { key: 'magnesium_oxide', label: 'MgO', drugClass: 'supplement', aliases: ['mgo', 'magnesium oxide'] },
  { key: 'folic_acid', label: 'Folic acid', drugClass: 'supplement', aliases: ['folate', 'folin'] },
  { key: 'potassium_phosphate', label: 'K3PO4', drugClass: 'supplement', aliases: ['k3po4', 'kpo4', 'phosphate', 'k phosphate', 'pot.phosphate'] },
  { key: 'potassium_chloride', label: 'KCl', drugClass: 'supplement', aliases: ['kcl', 'potassium chloride', 'kcl10meq ns補量'] },
  { key: 'potassium_gluconate', label: 'K-glu', drugClass: 'supplement', verified: true, aliases: ['kglu', 'k gluconate', 'potassium gluconate'] },
  { key: 'magnesium', label: 'MgSO4', drugClass: 'supplement', aliases: ['mgso4', 'magnesium'] },
  { key: 'sodium_bicarbonate', label: 'NaHCO3', drugClass: 'supplement', aliases: ['nahco3', 'bicarbonate', 'bicarb', 'bicar', 'bicarobonate', 'bicarobonate 0.8+0.8 *1', 'bicarobonate 1.2+1.2 *2'] },
  { key: 'calcium_carbonate', label: 'Calcium Carbonate, CaCO3', drugClass: 'supplement', verified: true, aliases: ['caco3', 'cal carbonate', 'cal carbonate 1 pck', 'calcium carbonate'] },
  { key: 'calcium_chloride', label: 'CaCl2', drugClass: 'supplement', verified: true, aliases: ['cacl 0.3+0.3=0.6cc', 'cacl2', 'cal chloride'] },
  { key: 'calcium_chloride_vitacal', label: 'CaCl2(Vitacal)', drugClass: 'supplement', verified: true, aliases: ['vitacaal', 'vitacaal 0.5+0.5cc x2', 'vitacal', 'vitacal*3', 'vitical'] },
  { key: 'calcium_gluconate', label: 'Calcium Gluconate', drugClass: 'supplement', verified: true, aliases: ['cal gluconate'] },
  { key: 'calcium_gluconate_calglon', label: 'Calcium Gluconate(Calglon)', drugClass: 'supplement', verified: true, aliases: ['cal gluconate 1+1 q8h 今天續用否?', 'cal gluconate+flush', 'calglon', 'calgon', 'calgon 3.1+3.1=6.2', 'calgon 6+6=12', 'calgon q12hprn'] },
  { key: 'dekas', label: 'DEKAs', drugClass: 'supplement', verified: true, aliases: ['dekas'] },
  { key: 'ferrum_hausmann', label: 'Ferrum(富鐵好嚼錠)', drugClass: 'supplement', verified: true, aliases: ['ferrum hausmann', 'ferrus hausmann'] },
  { key: 'ferrum_hemafer', label: 'Ferrum(Hemafer)', drugClass: 'supplement', verified: true, aliases: ['hemafer'] },
  { key: 'ferrum_sideral', label: 'Ferrum(Sideral)', drugClass: 'supplement', verified: true, aliases: ['sideral'] },
  { key: 'soonmelt', label: 'Soonmelt', drugClass: 'supplement', verified: true, aliases: ['soomelt', 'soonmelt'] },
  { key: 'vitamin_b', label: 'Vitamin B', drugClass: 'supplement', verified: true, aliases: ['vit b'] },
  { key: 'vitamin_c', label: 'Vitamin C', drugClass: 'supplement', verified: true, aliases: ['vit c tiw246', 'vitamin c', 'vitc'] },

  { key: 'prbc', label: 'pRBC', drugClass: 'blood', verified: true, aliases: ['rbc', 'packed rbc', 'prbcs', 'hb', 'prbc? daily外', 'prbc17', 'prbc2u', '血品 prbc12cc'] },
  { key: 'platelet', label: 'Platelet', drugClass: 'blood', verified: true, aliases: ['plt', 'sdp', 'apheresis platelet', 'plt1u daily外', 'plt1u 內', 'plt1u 半內半外', 'plt30', 'plt45cc', 'plt內'] },
  { key: 'ffp', label: 'FFP', drugClass: 'blood', verified: true, aliases: ['fresh frozen plasma', 'ffp12cc 半內半外', 'ffp13cc', 'ffp14ml', 'ffp17'] },
  { key: 'cryoprecipitate', label: 'Cryoprecipitate', drugClass: 'blood', aliases: ['cryo', 'cryoprecitpitate', 'cyo', 'cyro'] },
  { key: 'albumin', label: 'Albumin', drugClass: 'blood', verified: true, aliases: ['alb', '$albumin', 'alb*2', 'alb1', 'alb1 1 daily外 不打lasix', 'alb11', 'alb15cc+hs15cc', 'alb25+25 daily外', 'albimun', 'albumin25', 'albumin8cc', 'albunin', 'plasbumin'] },
  { key: 'ivig', label: 'IVIG', drugClass: 'blood', verified: true, aliases: ['immunoglobulin'] },
  { key: 'ivig_privigen', label: 'IVIG(Privigen)', drugClass: 'blood', verified: true, aliases: ['privigen'] },
  { key: 'mtp', label: 'MTP', drugClass: 'blood', verified: true, aliases: [] },
  { key: 'tranexamic', label: 'Transamin', drugClass: 'blood', aliases: ['transamin', 'tranexamic acid', 'transamine', 'transamine 2cc dose once', 'transamineq12h'] },
  { key: 'dextran', label: 'Dextran', drugClass: 'blood', aliases: [] },
  { key: 'deferoxamine', label: 'Deferoxamine(Desferal)', drugClass: 'blood', aliases: ['desferal'] },
  { key: 'epo', label: 'EPO', drugClass: 'blood', verified: true, aliases: ['erythropoietin', 'epoetin', 'recormon'] },
  { key: 'darbepoetin', label: 'Darbepoetin(Nesp)', drugClass: 'blood', aliases: ['nesp'] },
  { key: 'vitamin_k', label: 'Vit K', drugClass: 'blood', aliases: ['vit k', 'vit k1', 'vitamin k1', 'vitak1', 'vitk', 'vitk1'] },
  { key: 'vitamin_k_konakion', label: 'Vit K(Konakion)', drugClass: 'blood', aliases: ['vit k', 'vit k1', 'vitamin k1'] },
  { key: 'cytotect', label: 'Cytotect', drugClass: 'blood', verified: true, aliases: ['cytetect', 'cytotec qod 偶數日', 'cytotect'] },
  { key: 'gcsf', label: 'GCSF', drugClass: 'blood', verified: true, aliases: ['g csf', 'gcsf once', 'gcsf qd*3', 'granulocyte'] },
  { key: 'lprbc', label: 'LPRBC', drugClass: 'blood', verified: true, aliases: ['血品 lprbc'] },
  { key: 'whole_blood', label: 'Whole Blood', drugClass: 'blood', verified: true, aliases: ['whole blood'] },

  { key: 'biperiden_akinon', label: 'Biperiden(Akinon)', drugClass: 'neuro', aliases: ['akinon'] },
  { key: 'phenobarbital_luminal', label: 'Phenobarbital(Luminal)', drugClass: 'neuro', verified: true, aliases: ['luminal'] },
  { key: 'phenobarbital', label: 'Phenobarbital', drugClass: 'neuro', verified: true, aliases: ['pheno', 'phenobarbitone', 'phenobaribital'] },
  { key: 'levetiracetam_keppra', label: 'Levetiracetam(Keppra)', drugClass: 'neuro', verified: true, aliases: ['keppra'] },
  { key: 'levetiracetam', label: 'Levetiracetam', drugClass: 'neuro', verified: true, aliases: ['levetiracetam'] },
  { key: 'phenytoin_dilantin', label: 'Phenytoin(Dilantin)', drugClass: 'neuro', aliases: ['dilantin'] },
  { key: 'phenytoin_aleviatin', label: 'Phenytoin(Aleviatin)', drugClass: 'neuro', aliases: ['aleviatin'] },
  { key: 'phenytoin', label: 'Phenytoin', drugClass: 'neuro', aliases: ['phenytoin', 'dilatin'] },
  { key: 'valproate_depakine', label: 'Valproate(Depakine)', drugClass: 'neuro', aliases: ['depakine'] },
  { key: 'valproate', label: 'Valproate', drugClass: 'neuro', aliases: ['valproic acid', 'valproate sodium', 'deparkin'] },
  { key: 'lacosamide', label: 'Lacosamide(Vimpat)', drugClass: 'neuro', aliases: ['vimpat'] },
  { key: 'carbamazepine', label: 'Carbamazepine', drugClass: 'neuro', verified: true, aliases: ['carbamazepine'] },
  { key: 'clobazam', label: 'Clobazam', drugClass: 'neuro', verified: true, aliases: ['clobazem'] },
  { key: 'melatonin', label: 'Melatonin', drugClass: 'neuro', verified: true, aliases: ['melatonin'] },
  { key: 'piracetam', label: 'Piracetam', drugClass: 'neuro', verified: true, aliases: ['piracetam'] },
  { key: 'trileptal', label: 'Trileptal', drugClass: 'neuro', verified: true, aliases: ['trileptal'] },
  { key: 'zonisamide', label: 'Zonisamide', drugClass: 'neuro', verified: true, aliases: ['zonisamide'] },

  { key: 'hydrocortisone', label: 'Hydrocortisone', drugClass: 'endocrine', verified: true, aliases: ['solu cortef', 'hydrocort', 'hidrocortisone', 'hydorcortisone', 'hydrocortiosne', 'hydrocortisol', 'hydrocortison', 'hydroortisone 010\\'] },
  { key: 'prednisolone', label: 'Prednisolone', drugClass: 'endocrine', verified: true, aliases: ['prednisolone', 'pred', 'predinisoline', 'predinisolone'] },
  { key: 'dexamethasone', label: 'Dexamethasone', drugClass: 'endocrine', aliases: ['dexa', 'decadron', 'decadrone', 'decardon 1mg kg dose once', 'decardron'] },
  { key: 'methylprednisolone', label: 'Methylprednisolone(Solu-Medrol)', drugClass: 'endocrine', aliases: ['solu medrol', 'medrol', 'methylprednisolon', 'medason', 'methyl', 'methylpres'] },
  { key: 'levothyroxine_eltroxin', label: 'Levothyroxine(Eltroxin)', drugClass: 'endocrine', verified: true, aliases: ['eltroxine', 'eltroxin'] },
  { key: 'levothyroxine', label: 'Levothyroxine', drugClass: 'endocrine', verified: true, aliases: ['levothyroxine', 'levothryroxine', 'thyroxine', 'levothyroxin'] },
  { key: 'insulin', label: 'Insulin', drugClass: 'endocrine', aliases: ['ri', 'regular insulin', 'humulin'] },
  { key: 'octreotide', label: 'Somatostatin／Octreotide', drugClass: 'endocrine', aliases: ['somatostatin', 'sandostatin', 'somastatin', 'somatostadin'] },
  { key: 'diazoxide', label: 'Diazoxide', drugClass: 'endocrine', aliases: ['proglycem'] },
  { key: 'glucagon', label: 'Glucagon', drugClass: 'endocrine', aliases: [] },
  { key: 'cyclosporine', label: 'Cyclosporine', drugClass: 'endocrine', aliases: ['ciclosporin', 'sandimmun', 'ciclosporine'] },
  { key: 'rolikan', label: 'NaHCO3(Rolikan)', drugClass: 'endocrine', verified: true, aliases: ['rolikan*1'] },
  { key: 'carbimazole', label: 'Carbimazole', drugClass: 'endocrine', verified: true, aliases: ['carbimazole 0.5mg kg =', 'carbimazole 0.7mg kg ='] },
  { key: 'cortisone', label: 'Cortisone', drugClass: 'endocrine', verified: true, aliases: ['cortisone'] },
  { key: 'desmopressin', label: 'Desmopressin, DDAVP', drugClass: 'endocrine', verified: true, aliases: ['ddavp'] },
  { key: 'desmopressin_minirin', label: 'Desmopressin(Minirin)', drugClass: 'endocrine', verified: true, aliases: ['minirin'] },
  { key: 'fludrocortisone_florinef', label: 'Fludrocortisone(Florinef)', drugClass: 'endocrine', verified: true, aliases: ['florinef'] },
  { key: 'insulin_infusion', label: 'Intravenous insulin infusion, IVII', drugClass: 'endocrine', verified: true, aliases: ['ivii'] },
  { key: 'prednisolone_kidsolone', label: 'Prednisolone(Kidsolone)', drugClass: 'endocrine', verified: true, aliases: ['kidsolone', 'kidsolon'] },
  { key: 'sintrix', label: 'Sintrix', drugClass: 'other', verified: true, aliases: ['sintrixq12hv'] },

  { key: 'pn', label: 'PN', drugClass: 'fluid', verified: true, aliases: ['tpn', 'ppn', 'balance pn'] },
  { key: 'taita_no5', label: 'Taita No.5', drugClass: 'fluid', verified: true, aliases: ['tai', 'tai5', 'tai.5', 't5', 'taita no.5', 'taita 5', '台五', 'taita5', 'taita#5', '2合1換台5', 'iv ta. no5', 'tail.5', 'tait', 'tait5', 'taitia#5', '台5'] },
  { key: 'dextrose_d5w', label: 'Dextrose, D5W', drugClass: 'fluid', verified: true, aliases: ['d5w', 'd5', 'd5s', 'd5-1'] },
  { key: 'dextrose_d5_1_9_9w', label: 'Dextrose, D5.1-9.9W', drugClass: 'fluid', verified: true, aliases: [] },
  { key: 'dextrose_d10w', label: 'Dextrose, D10W', drugClass: 'fluid', verified: true, aliases: ['d10w', 'd10', 'd10w*2', 'd10w三合一'] },
  { key: 'dextrose_above_d10w', label: 'Dextrose, above D10W', drugClass: 'fluid', verified: true, sortKey: 'Dextrose, D10.1W', aliases: ['d11', 'd11.5w', 'd11.6', 'd11.6w', 'd11aa2', 'd11w', 'd12.2', 'd12aa2', 'd14', 'd14.8', 'd14w', 'd16', 'd16w', 'd18w', 'd19.6w', 'd20', 'd20w', 'd20w 半內半外', 'd20w 外', 'd20w+hco3', 'd22w', 'd24.5w', 'd24w', 'd25w', 'd30', 'd50w'] },
  { key: 'normal_saline', label: 'Normal Saline, NS', drugClass: 'fluid', verified: true, aliases: ['ns', 'saline', 'n s', 'n s 15ml kg at', 'n s 17cc once', 'n s 60cc at ambulance+nicu', 'n s challenge', 'n s challenge 30cc*2', 'n s challenge for shock', 'ns=30ml'] },
  { key: 'saline_3_percent', label: '3% Saline', drugClass: 'fluid', aliases: ['3%', '3%s', '3% saline', '3% nacl', '加3%s', '加3%', '3%nacl', '3%saline'] },
  { key: 'amino_acid', label: 'AA, Amiyu', drugClass: 'fluid', verified: true, aliases: ['amiyu', 'aminoacid', 'amino acid', 'amyu'] },
  { key: 'arterial_line', label: 'A-line', drugClass: 'fluid', verified: true, aliases: ['a line', 'aline', 'a-line', 'a-line(Saline)', 'a-line(1/2 Saline)', 'a line*2'] },
  { key: 'ua_line', label: 'UA', drugClass: 'fluid', verified: true, aliases: ['ua', 'uac', 'ua??'] },
  { key: 'uv_line', label: 'UV', drugClass: 'fluid', verified: true, aliases: ['uv', 'uvc'] },
  { key: 'central_line', label: 'CVC／PICC', drugClass: 'fluid', verified: true, aliases: ['cvc', 'picc', 'cvp'] },
  { key: 'heparin', label: 'Heparin', drugClass: 'fluid', verified: true, aliases: ['hep', 'heaprin', 'hepain', 'hs+heprain'] },
  { key: 'aa_aminopoly_h', label: 'AA, Aminopoly-H', drugClass: 'fluid', verified: true, aliases: ['aminopoly', 'aminopoly h', 'aminopolyh'] },
  { key: 'aa_aminosteril', label: 'AA, Aminosteril', drugClass: 'fluid', verified: true, aliases: ['aminosteril'] },
  { key: 'aa_dipeptiven', label: 'AA, Dipeptiven', drugClass: 'fluid', verified: true, aliases: ['dipeptiven'] },
  { key: 'cvvh', label: 'Continuous Venovenous Hemofiltration, CVVH', drugClass: 'fluid', verified: true, aliases: ['cvvh'] },
  { key: 'distilled_water', label: 'Distilled Water', drugClass: 'fluid', verified: true, aliases: ['sod+dis water'] },
  { key: 'hickman_catheter', label: 'Hickman Catheter', drugClass: 'fluid', verified: true, aliases: ['hickman'] },
  { key: 'penrose_drain', label: '引流管(Penrose)', drugClass: 'fluid', verified: true, aliases: ['penrose'] },
  { key: 'pn_2_in_1', label: '2-in-1', drugClass: 'fluid', verified: true, aliases: ['2 in', '2in1', '2合1', '2合一', '二合一'] },
  { key: 'pn_3_in_1', label: '3-in-1', drugClass: 'fluid', verified: true, aliases: ['d7 三合一', '三合一'] },
  { key: 'pn_4_in_1', label: '4-in-1', drugClass: 'fluid', verified: true, aliases: ['4 in', '4合一', '四合一'] },
  { key: 'port_a', label: 'Port-A', drugClass: 'fluid', verified: true, aliases: ['port a'] },
  { key: 'saline_1_2', label: '1/2 Saline', drugClass: 'fluid', verified: true, aliases: ['0.45s', '0.45s for na', '0.45s replace uop', '1 2s 10cc 外', 'half saline'] },
  { key: 'saline_1_3', label: '1/3 Saline', drugClass: 'fluid', verified: true, aliases: [] },
  { key: 'saline_2_percent', label: '2% Saline', drugClass: 'fluid', verified: true, aliases: ['2%s'] },
  { key: 'smoflipid', label: 'SMOFlipid', drugClass: 'fluid', verified: true, aliases: ['smof', 'smof lipid'] },
  { key: 'swan_ganz', label: 'Swan Ganz', drugClass: 'fluid', verified: true, aliases: ['swan ganz'] },
  { key: 'taita_no_1', label: 'Taita No.1', drugClass: 'fluid', verified: true, aliases: [] },

  { key: 'allermin', label: 'Allermin', drugClass: 'other', verified: true, aliases: ['allermin q6hv'] },
  { key: 'carstin', label: 'Carstin', drugClass: 'other', verified: true, aliases: ['carstin'] },
  { key: 'cetirizine', label: 'Cetirizine', drugClass: 'other', verified: true, aliases: ['cetirizine'] },
  { key: 'contrast', label: 'Contrast', drugClass: 'other', verified: true, aliases: ['contrast'] },
  { key: 'contrast_omnipaque', label: 'Contrast(Omnipaque)', drugClass: 'other', verified: true, aliases: ['** omnipaque'] },
  { key: 'cyproheptadine_periactin', label: 'Cyproheptadine(Periactin)', drugClass: 'other', verified: true, aliases: ['periactin'] },
  { key: 'cypromin', label: 'Cypromin', drugClass: 'other', verified: true, aliases: ['cypormin', 'cypromin'] },
  { key: 'cytarabine', label: 'Cytarabine, Ara-C', drugClass: 'other', verified: true, aliases: ['ara c'] },
  { key: 'defibrotide', label: 'Defibrotide', drugClass: 'other', verified: true, aliases: ['defibrotide', 'defibrotide q6h *3'] },
  { key: 'etoposide', label: 'Etoposide', drugClass: 'other', verified: true, aliases: ['etoposide'] },
  { key: 'evac', label: 'EVAC', drugClass: 'other', verified: true, aliases: ['evac'] },
  { key: 'glycine', label: 'Glycine', drugClass: 'other', verified: true, aliases: ['glycin'] },
  { key: 'kalimate', label: 'Kalimate', drugClass: 'other', verified: true, aliases: ['kalimate'] },
  { key: 'leucovorin', label: 'Leucovorin', drugClass: 'other', verified: true, aliases: ['leucovorin'] },
  { key: 'mesna', label: 'Mesna', drugClass: 'other', verified: true, aliases: ['mesna'] },
  { key: 'mycophenolate_mofetil', label: 'Mycophenolate mofetil, MMF', drugClass: 'other', verified: true, aliases: [] },
  { key: 'myozyme', label: 'Myozyme', drugClass: 'other', verified: true, aliases: ['myozyme'] },
  { key: 'neocate', label: 'Neocate', drugClass: 'other', verified: true, aliases: ['neocate', 'neocate 1 s', 'neocate 2 3 s'] },
  { key: 'rasburicase', label: 'Rasburicase', drugClass: 'other', verified: true, aliases: ['rasburicase', 'raspuricase'] },
  { key: 'resin', label: 'Resin', drugClass: 'other', verified: true, aliases: ['resin'] },
  { key: 'rituximab', label: 'Rituximab', drugClass: 'other', verified: true, aliases: ['rituximab'] },
  { key: 'tocilizumab', label: 'Tocilizumab', drugClass: 'other', verified: true, aliases: ['tocilizumab'] }
]

const COMBINATIONS = [
  { pattern: 'a+g', keys: ['ampicillin', 'gentamicin'] },
  { pattern: 'a+c', keys: ['ampicillin', 'cefotaxime'] },
  { pattern: 'ampi+genta', keys: ['ampicillin', 'gentamicin'] },
  { pattern: 'ampi+claforan', keys: ['ampicillin', 'cefotaxime'] },
  { pattern: 'a+m', keys: ['ampicillin', 'meropenem'] },
  { pattern: 'v+m', keys: ['vancomycin', 'meropenem'] },
  { pattern: 'v+c', keys: ['vancomycin', 'cefotaxime'] },
  { pattern: 't+m', keys: ['teicoplanin', 'meropenem'] },
  { pattern: 'teico+mepem', keys: ['teicoplanin', 'meropenem'] },
  { pattern: 'a q8h+c', keys: ['ampicillin', 'cefotaxime'] },
  { pattern: 'a q8hv+c', keys: ['amoxicillin', 'clavulanate'] },
  { pattern: 'albumine 4cc+4cc+lasix*4hr', keys: ['albumin', 'furosemide_lasix'] },
  { pattern: 'amp+cal', keys: ['ampicillin', 'cefotaxime'] },
  { pattern: 'ampicilllin+gentamicin12', keys: ['ampicillin', 'gentamicin'] },
  { pattern: 'cm eyedrops+tetracycline', keys: ['tetracycline', 'chloramphenicol_eye_drops'] },
  { pattern: 'd10.33', keys: ['dextrose_d10w', 'saline_1_3'] },
  { pattern: 'd10w3%', keys: ['dextrose_d10w', 'saline_3_percent'] },
  { pattern: 'd12.6w', keys: ['saline_3_percent', 'dextrose_above_d10w'] },
  { pattern: 'd5.33', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'd5.334', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'd5.33s', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'd5.33s`', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'd5.45s', keys: ['dextrose_d5w', 'saline_1_2'] },
  { pattern: 'd5.ns', keys: ['dextrose_d5w', 'normal_saline'] },
  { pattern: 'd50.33', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'd51', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'd5ns', keys: ['dextrose_d5w', 'normal_saline'] },
  { pattern: 'd5ns+10cckcl', keys: ['dextrose_d5w', 'potassium_chloride'] },
  { pattern: 'd5w.33s', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'd5w1', keys: ['dextrose_d5w', 'saline_1_3'] },
  { pattern: 'epi&pulmicort', keys: ['epinephrine', 'budesonide'] },
  { pattern: 'ivf kcl.33', keys: ['potassium_chloride', 'saline_1_3'] },
  { pattern: 'kclns', keys: ['potassium_chloride', 'normal_saline'] },
  { pattern: 'po entecavir mmf', keys: ['entecavir', 'mycophenolate_mofetil'] },
  { pattern: 'po norvasc qd+carvedilol', keys: ['carvedilol', 'amlodipine_norvasc'] },
  { pattern: 'tai1+d50', keys: ['taita_no_1', 'dextrose_above_d10w'] },
  { pattern: 'tei+men', keys: ['teicoplanin', 'meropenem'] },
  { pattern: 'tei+mep )', keys: ['teicoplanin', 'meropenem'] },
  { pattern: 'vitb and c', keys: ['vitamin_b', 'vitamin_c'] },
  { pattern: '優&寶', keys: ['vitd3_youbaodi', 'polyvitamin_baoyier'] },
  { pattern: '大夜換d5.33', keys: ['dextrose_d5w', 'saline_1_3'] }
]

const PLACEHOLDERS = new Set(['drug', 'for drug', 'drugs', '藥', '用藥', 'medication', 'med', 'meds', '-', 'x', 'none', 'nil'])

const FREQUENCY = /^(q\d*[dhm]?|qd|bid|tid|qid|qod|qw\d*|hs|prn|st|stat|ac|pc|qn|qam|qpm|qhs|po|iv|im|ivd|ivf|ivp|sc|ng|og|pr|neb|inh|ih|drip|pump|pure|run|running|now|then|off|dc|d\/c|bg|keep|kvo|start|starting|stop|stopped|since|from|until|till|noon|loading|maintain)$/

const UNIT = /^(cc|ml|mg|mcg|ug|g|gm|kg|u|iu|meq|mmol|mosm|drop|drops|gtt|tab|tabs|cap|caps|capsule|amp|amps|vial|pack|packs|pkg|dose|doses|susp|syrup|sol|soln|包|顆|支|瓶|%|x|#|\+)$/

function isDroppable (token) {
  const text = String(token).replace(/[.\-_+]+$/, '')
  return text === '' || FREQUENCY.test(text) || UNIT.test(text) ||
    /^[\d.]+[a-z%#]*$/.test(text) || /^\d+[-–]\d+$/.test(text)
}

const PLUS_DOSE = /^[\d.]+(cc|ml|mg|mcg|ug|g|gm|u|iu|meq|drop|drops|gtt|pkg|cap|tab)?$/
function isPlusDose (segment) {
  return segment === '' || PLUS_DOSE.test(segment) || FREQUENCY.test(segment)
}

function normalizeItem (item) {
  let text = String(item === undefined || item === null ? '' : item).toLowerCase().trim()
  if (!text) {
    return ''
  }

  text = text.replace(/（/g, '(').replace(/）/g, ')')
  text = text.replace(/\([^)]*\)/g, ' ')
  text = text.replace(/\(.*$/, ' ')
  text = text.replace(/[~～].*$/, ' ')
  text = text.replace(/[,;、，。:：]+/g, ' ')
  text = text.replace(/[-–—]/g, ' ')
  text = text.replace(/\s*\+\s*/g, '+')

  const parts = text.split(/[\s/]+/).filter(Boolean)
  if (!parts.length) {
    return ''
  }
  for (;;) {
    const last = parts[parts.length - 1]
    const plus = last.lastIndexOf('+')
    if (plus > 0 && isPlusDose(last.slice(plus + 1))) {
      parts[parts.length - 1] = last.slice(0, plus)
      continue
    }
    if (parts.length > 1 && isDroppable(last)) {
      parts.pop()
      continue
    }
    break
  }

  return parts.join(' ').replace(/^[\s+]+/, '').replace(/[\s.\-_+]+$/, '').trim()
}

const review = require('./drugReview')
for (const form of review.NOT_DRUGS) {
  PLACEHOLDERS.add(form)
}

const BY_KEY = new Map(DRUGS.map(drug => [drug.key, drug]))

const ALIASES = new Map()
function register (text, keys) {
  const normalized = normalizeItem(text)
  if (!normalized) {
    return
  }
  if (!ALIASES.has(normalized)) {
    ALIASES.set(normalized, keys)
  }
}
for (const drug of DRUGS) {
  const keyText = drug.key.replace(/_/g, ' ')
  if (normalizeItem(keyText) === keyText) {
    register(keyText, [drug.key])
  }
  if (!/[(（]/.test(drug.label)) {
    register(drug.label, [drug.key])
  }
  for (const alias of drug.aliases || []) {
    register(alias, [drug.key])
  }
}
for (const combo of COMBINATIONS) {
  ALIASES.set(normalizeItem(combo.pattern), combo.keys.slice())
}

const CJK_ALIASES = Array.from(ALIASES.entries())
  .filter(([name]) => /^[㐀-鿿]{2,}$/.test(name))

function resolveDrugKey (item) {
  const keys = lookup(normalizeItem(item))
  return keys.length === 1 ? keys[0] : ''
}

const MATCH_KINDS = ['exact', 'split', 'scan', 'none']

function lookup (normalized, withRules) {
  if (!normalized) {
    return []
  }
  const hit = ALIASES.get(normalized)
  if (hit) {
    return hit
  }
  if (BY_KEY.has(normalized)) {
    return [normalized]
  }
  return withRules === false ? [] : dextroseByConcentration(normalized)
}

const DEXTROSE = /^d(\d+)(?:\.(\d+))?w?$/
const SALINE_FRACTIONS = new Set(['33', '45', '2', '225'])
function dextroseByConcentration (normalized) {
  const match = DEXTROSE.exec(normalized)
  if (!match) {
    return []
  }
  const whole = Number(match[1])
  if ((whole === 5 || whole === 10) && SALINE_FRACTIONS.has(match[2])) {
    return []
  }
  const value = Number(match[1] + (match[2] ? '.' + match[2] : ''))
  if (value === 5) {
    return ['dextrose_d5w']
  }
  if (value > 5 && value < 10) {
    return ['dextrose_d5_1_9_9w']
  }
  if (value === 10) {
    return ['dextrose_d10w']
  }
  return value > 10 && value <= 70 ? ['dextrose_above_d10w'] : []
}

const SCAN_WINDOW = 3

function drugsInItem (item) {
  const text = String(item === undefined || item === null ? '' : item)
  const first = resolveItem(text)
  if (first.keys.length || !/[(（]/.test(text) || (first.match === 'placeholder' && first.normalized)) {
    return first
  }
  const retry = resolveItem(text.replace(/[()（）]/g, ' '))
  return retry.keys.length ? { keys: retry.keys, match: 'scan', normalized: first.normalized } : first
}

function resolveItem (item) {
  const normalized = normalizeItem(item)
  if (!normalized) {
    return { keys: [], match: 'placeholder', normalized: '' }
  }
  if (PLACEHOLDERS.has(normalized)) {
    return { keys: [], match: 'placeholder', normalized: normalized }
  }

  const whole = lookup(normalized)
  if (whole.length) {
    return { keys: whole.slice(), match: 'exact', normalized: normalized }
  }

  const joined = joinedLookup(normalized)
  if (joined.length) {
    return { keys: joined.slice(), match: 'exact', normalized: normalized }
  }

  const parts = normalized.split('+').map(part => part.trim()).filter(Boolean)
  if (parts.length >= 2) {
    const keys = []
    let complete = true
    for (const part of parts) {
      const one = lookup(normalizeItem(part))
      if (!one.length) {
        complete = false
        break
      }
      addAll(keys, one)
    }
    if (complete) {
      return { keys: keys, match: 'split', normalized: normalized }
    }
  }

  let found = windowScan(normalized.split(/\s+/).filter(Boolean), scanInsideToken)

  if (!found.length) {
    found = windowScan(normalized.split(/[\s+]+/).filter(Boolean))
  }
  if (found.length) {
    return { keys: found, match: 'scan', normalized: normalized }
  }

  return { keys: [], match: 'none', normalized: normalized }
}

function scanInsideToken (token, found) {
  if (token.indexOf('+') !== -1) {
    const joined = joinedLookup(token)
    if (joined.length) {
      addAll(found, joined)
      return
    }
    for (const part of token.split('+')) {
      if (part.length >= 2) {
        addAll(found, lookup(normalizeItem(part)))
      }
    }
  }
  for (const [name, keys] of CJK_ALIASES) {
    if (token !== name && token.indexOf(name) !== -1) {
      addAll(found, keys)
    }
  }
}

function windowScan (tokens, onMiss) {
  const found = []
  for (let i = 0; i < tokens.length;) {
    let taken = 0
    for (let size = Math.min(SCAN_WINDOW, tokens.length - i); size >= 1; size -= 1) {
      const phrase = tokens.slice(i, i + size).join(' ')
      if (phrase.length < 2) {
        continue
      }
      const hit = lookup(phrase, i === 0 || /w$/.test(phrase))
      if (hit.length) {
        addAll(found, hit)
        taken = size
        break
      }
    }
    if (!taken && onMiss) {
      onMiss(tokens[i], found)
    }
    i += taken || 1
  }
  return found
}

function joinedLookup (text) {
  return text.indexOf('+') === -1 ? [] : lookup(text.replace(/\+/g, ' '))
}

function addAll (target, keys) {
  for (const key of keys) {
    if (target.indexOf(key) === -1) {
      target.push(key)
    }
  }
}

function drugRowsFromRecord (wm) {
  const source = wm || {}
  const rows = []
  const seen = new Set()

  const collect = function (value, route) {
    for (const row of parseRows(value)) {
      const raw = String(row.item === undefined || row.item === null ? '' : row.item).trim()
      if (!raw) {
        continue
      }
      const found = drugsInItem(raw)
      if (found.match === 'placeholder') {
        continue
      }
      const keys = found.keys.length ? found.keys : ['']
      for (const key of keys) {
        const once = route + '|' + key
        if (seen.has(once)) {
          continue
        }
        seen.add(once)
        rows.push({ drugKey: key, route: route, matchKind: found.match, rawItem: raw })
      }
    }
  }

  collect(source.continuousVolume, 'continuous')
  collect(source.bolusVolume, 'bolus')
  return rows
}

function parseRows (value) {
  if (Array.isArray(value)) {
    return value.filter(row => row && typeof row === 'object')
  }
  const text = String(value === undefined || value === null ? '' : value).trim()
  if (!text || text === '[]') {
    return []
  }
  try {
    const parsed = JSON.parse(text)
    return Array.isArray(parsed) ? parsed.filter(row => row && typeof row === 'object') : []
  } catch (error) {
    return []
  }
}

function drugTable () {
  return DRUGS.map(function (drug) {
    return {
      key: drug.key,
      label: drug.label,
      drugClass: drug.drugClass,
      classLabel: (DRUG_CLASSES.find(one => one.key === drug.drugClass) || {}).label || drug.drugClass,
      verified: Boolean(drug.verified),
      sortKey: drug.sortKey || drug.label
    }
  })
}

const ORAL_DRUG_KEYS = new Set([
  'domperidone', 'racecadotril', 'diosmectite', 'ursodeoxycholic', 'simethicone', 'dimethicone_gasmin',
  'dimethicone_kascoal', 'lactulose', 'sennoside', 'silymarin', 'cholestyramine', 'misoprostol_cytotec',
  'lansoprazole', 'infloran', 'biogaia', 'bacide', 'miyarisan', 'probiotics',
  'vitamin_d', 'vitd3_youbaodi', 'multivitamin', 'polyvitamin_baoyier', 'dekas', 'folic_acid',
  'iron', 'iron_xintieduo', 'ferrum_hausmann', 'ferrum_hemafer', 'ferrum_sideral',
  'calcium_all_right', 'calcium_carbonate', 'zinc_yimiaoer', 'magnesium_oxide', 'potassium_gluconate',
  'chloral_hydrate', 'acetaminophen', 'acetaminophen_antiphen',
  'captopril', 'propranolol', 'propranolol_inderal', 'sildenafil', 'sildenafil_revatio', 'sildenafil_viagra',
  'amlodipine_norvasc', 'carvedilol', 'carvedilol_dilatrend', 'nifedipine', 'aspirin',
  'spironolactone', 'thiazide', 'acetazolamide',
  'theophylline', 'theophylline_ventol', 'procaterol', 'carbocysteine',
  'prednisolone', 'prednisolone_kidsolone', 'levothyroxine', 'levothyroxine_eltroxin',
  'fludrocortisone_florinef', 'carbimazole', 'desmopressin_minirin', 'diazoxide', 'cortisone',
  'trileptal', 'zonisamide', 'clobazam', 'carbamazepine', 'melatonin',
  'amoxicillin', 'cefixime', 'cephalexin', 'cephalexin_ulexin', 'valganciclovir', 'entecavir', 'nystatin',
  'cetirizine', 'cyproheptadine_periactin', 'cypromin', 'kalimate', 'neocate'
])

const WRITTEN_PO = /(^|[^a-z0-9])po([^a-z0-9]|$)|口服/
const WRITTEN_IV = /(^|[^a-z0-9])iv[dfp]?([^a-z0-9]|$)/

function guessBolusRoute (item) {
  const text = String(item === undefined || item === null ? '' : item).toLowerCase()
  if (WRITTEN_PO.test(text)) {
    return 'PO'
  }
  if (WRITTEN_IV.test(text)) {
    return 'IV'
  }
  const keys = drugsInItem(text).keys
  return keys.length && keys.every(key => ORAL_DRUG_KEYS.has(key)) ? 'PO' : 'IV'
}

function fillBolusRoutes (rows) {
  return (rows || []).map(function (row) {
    if (!row || typeof row !== 'object' || row.route) {
      return row
    }
    return Object.assign({}, row, { route: guessBolusRoute(row.item), routeAuto: true })
  })
}

module.exports = {
  DRUG_CLASSES: DRUG_CLASSES,
  MATCH_KINDS: MATCH_KINDS,
  DRUGS: DRUGS,
  COMBINATIONS: COMBINATIONS,
  normalizeItem: normalizeItem,
  resolveDrugKey: resolveDrugKey,
  drugsInItem: drugsInItem,
  drugRowsFromRecord: drugRowsFromRecord,
  drugTable: drugTable,
  ORAL_DRUG_KEYS: ORAL_DRUG_KEYS,
  guessBolusRoute: guessBolusRoute,
  fillBolusRoutes: fillBolusRoutes
}
