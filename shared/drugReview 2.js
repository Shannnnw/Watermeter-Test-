'use strict'

const NOT_DRUGS = [
  '**扣量**', '**扣量** cvvh 脫水', '0000 除18', '0300 除21', '0600 除24', '0900 除3',
  '1 2 s', '104kcal kg d', '109kcal kg d', '1200 除6', '1500 除9', '1800 除12',
  '2', '2 2 半內半外', '20cc q3h x3', '2100 除15', '3 2 半內半外', '30cc q3h x3',
  '4 29 100+20% =', '6', '6 20 的drug', '81kcal kg d', 'a',
  'a.a', 'aa', 'aa 0.9g kg d', 'aa 0.9g kg day', 'bm prenan', 'cry',
  'd', 'enteral tube feeding', 'feeding *2', 'feeding 5 cc q4h =30', 'feeding 50 cc 1 meal', 'fluid during op',
  'for drug ?????', 'for drugs', 'for pcvl', 'free water', 'hbv cdc', 'hidra',
  'insensible loss', 'irrigation', 'iv', 'iv for drug', 'iv 給藥水', 'ivf',
  'jp', 'jp ***********', 'jp replacement l r', 'jp 補量', 'keep line', 'line',
  'lr replacement', 'mg', 'milk 外 20*6', 'milk 外 35*6', 'milk 外 50*6', 'ng drain',
  'no', 'no anti', 'npo', 'npo 2餐', 'npo*2', 'npo兩餐 during bt',
  'npo前吃進7.5ml', 'npo補tai5', 'n一餐補量', 'op fluid', 'op中', 'or',
  'or fluid', 'oral contrast', 'oral medication', 'other', 'pcv', 'pigtail drain',
  'po drug', 'po for drug', 'rbc外', 'replacement', 'sedation n s', 'sheath',
  'start feeding', 'stool', 't', 'total', 'tpn試算', 'transfusion',
  'try glc water 50cc*5', 'try water', 'v', '一餐', '假設ng+jp', '假設尿尿',
  '其他藥', '口服灌藥', '口服藥', '口服藥+口服開水', '四餐奶55', '外科給水',
  '多補的尿', '奶', '奶 20*6 =120 外', '奶半量', '寶', '小安素',
  '拔管半量', '救aline', '早上含舊的pump for drug', '早上的兩餐5cc', '明prbc', '架設ng+jp',
  '沒吃不補量', '熱量 103kcal kg protein', '熱量 45.7kcal kg protein', '熱量 56kcal kg protein', '熱量 67.8kcal kg protein', '熱量 91kcal kg protein',
  '白班點滴+吃', '自己配', '自配點滴', '血品補量 daily外', '術中', '術中 iv 228 cc wb',
  '補尿', '補水', '補量', '輸血15ml kg 半內半外', '輸血時 iv 0.5cc hr', '限鈉飲食',
  '高能量點滴', '麻醉給藥'
]

module.exports = { NOT_DRUGS: NOT_DRUGS }
