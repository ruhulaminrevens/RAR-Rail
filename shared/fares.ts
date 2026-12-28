/**
 * Fares the official portal showed for a train between two stations (eticket.railway.gov.bd search results), read on
 * 2026-12-28 for journeys on 4 and 5 January 2027. They include VAT where the portal adds it. A train's classes are
 * those found here; a class can be missing on a shorter part of its route.
 */

/** from>to | trains | class fare, ... */
export const PORTAL_FARES = `
benapole>dhaka|795|AC_S 1380,SNIGDHA 1150,S_CHAIR 600
bhuapur>dhaka|800|SNIGDHA 529,S_CHAIR 275
burimari>dhaka|810|S_CHAIR 775
burimari>santahar|714|S_CHAIR 305
chandpur>chattogram|730|F_SEAT 357,F_CHAIR 357,S_CHAIR 230,SHOVAN 195
chapainawabganj>dhaka|792|AC_S 1288,SNIGDHA 1070,S_CHAIR 565
chapainawabganj>rajshahi|792|AC_S 161,SNIGDHA 138,S_CHAIR 75
chapainawabganj>rajshahi|110|F_SEAT 104,S_CHAIR 65,SHOVAN 55
chattogram>chandpur|729|F_SEAT 357,F_CHAIR 357,S_CHAIR 230,SHOVAN 195
chattogram>coxs_bazar|722|AC_B 867,SNIGDHA 455,S_CHAIR 240
chattogram>coxs_bazar|816|AC_S 602,SNIGDHA 501,S_CHAIR 264
chattogram>coxs_bazar|821,823|F_SEAT 368,F_CHAIR 368,S_CHAIR 240,SHOVAN 200
chattogram>dhaka|741|AC_B 1591,SNIGDHA 857,F_BERTH 1080,S_CHAIR 450
chattogram>dhaka|815|AC_B 1746,SNIGDHA 943,S_CHAIR 495
chattogram>dhaka|703|AC_S 1030,SNIGDHA 857,F_SEAT 685,S_CHAIR 450
chattogram>dhaka|721,801|AC_S 1030,SNIGDHA 857,S_CHAIR 450
chattogram>dhaka|701,787|AC_S 1133,SNIGDHA 943,F_SEAT 754,S_CHAIR 495
chattogram>dhaka|813|AC_S 1133,SNIGDHA 943,S_CHAIR 495
chattogram>jamalpur_town|785|AC_S 1248,SNIGDHA 1041,F_SEAT 834,S_CHAIR 545
chattogram>sylhet|723|AC_B 1678,SNIGDHA 909,S_CHAIR 475
chattogram>sylhet|719|AC_S 1087,SNIGDHA 909,S_CHAIR 475
chilahati>dhaka|766|AC_B 2333,SNIGDHA 1271,S_CHAIR 665
chilahati>dhaka|806|AC_S 1524,SNIGDHA 1271,S_CHAIR 665
chilahati>khulna|748|AC_B 2028,SNIGDHA 1104,S_CHAIR 575
chilahati>khulna|728|AC_S 1323,SNIGDHA 1104,S_CHAIR 575
chilahati>rajshahi|734|AC_S 725,S_CHAIR 315
chilahati>rajshahi|732|S_CHAIR 315
coxs_bazar>chattogram|815|AC_B 949,SNIGDHA 501,S_CHAIR 264
coxs_bazar>chattogram|721|AC_S 547,SNIGDHA 455,S_CHAIR 240
coxs_bazar>chattogram|822,824|F_SEAT 368,F_CHAIR 368,S_CHAIR 240,SHOVAN 200
coxs_bazar>dhaka|815|AC_B 2644,SNIGDHA 1443,S_CHAIR 754
coxs_bazar>dhaka|721|AC_S 1570,SNIGDHA 1311,S_CHAIR 685
coxs_bazar>dhaka|813|AC_S 1728,SNIGDHA 1443,S_CHAIR 754
dewanganj_bazar>dhaka|708|AC_S 587,SNIGDHA 489,F_SEAT 391,S_CHAIR 255
dewanganj_bazar>dhaka|744|SNIGDHA 489,S_CHAIR 255
dhaka>benapole|796|AC_B 2115,SNIGDHA 1150,S_CHAIR 600
dhaka>bhuapur|799|SNIGDHA 529,S_CHAIR 275
dhaka>burimari|809|SNIGDHA 1484,S_CHAIR 775
dhaka>chapainawabganj|791|AC_S 1288,SNIGDHA 1070,S_CHAIR 565
dhaka>chattogram|742|AC_B 1591,SNIGDHA 857,F_BERTH 1080,S_CHAIR 450
dhaka>chattogram|722|AC_B 1591,SNIGDHA 857,S_CHAIR 450
dhaka>chattogram|704|AC_S 1030,SNIGDHA 857,F_SEAT 685,S_CHAIR 450
dhaka>chattogram|802|AC_S 1030,SNIGDHA 857,S_CHAIR 450
dhaka>chattogram|702,788|AC_S 1133,SNIGDHA 943,F_SEAT 754,S_CHAIR 495
dhaka>chattogram|816|AC_S 1133,SNIGDHA 943,S_CHAIR 495
dhaka>chattogram|814|SNIGDHA 943,S_CHAIR 495
dhaka>chilahati|805|AC_B 2333,SNIGDHA 1271,S_CHAIR 665
dhaka>chilahati|765|AC_S 1524,SNIGDHA 1271,S_CHAIR 665
dhaka>coxs_bazar|722|AC_B 2408,SNIGDHA 1311,S_CHAIR 685
dhaka>coxs_bazar|814|AC_B 2644,SNIGDHA 1443,S_CHAIR 754
dhaka>coxs_bazar|816|AC_S 1728,SNIGDHA 1443,S_CHAIR 754
dhaka>dewanganj_bazar|707|AC_S 587,SNIGDHA 489,F_SEAT 391,S_CHAIR 255
dhaka>dewanganj_bazar|743|SNIGDHA 489,S_CHAIR 255
dhaka>khulna|764|AC_B 2385,SNIGDHA 1300,S_CHAIR 680
dhaka>khulna|726|AC_S 1432,SNIGDHA 1196,S_CHAIR 625
dhaka>kishoreganj|781|AC_S 414,SNIGDHA 345,S_CHAIR 180
dhaka>kishoreganj|737,749|F_SEAT 276,F_CHAIR 276,S_CHAIR 180,SHOVAN 150
dhaka>kurigram|797|AC_B 2408,SNIGDHA 1311,S_CHAIR 685
dhaka>lalmonirhat|751|AC_B 2385,SNIGDHA 1300,S_CHAIR 680
dhaka>lalmonirhat|809|AC_S 1559,SNIGDHA 1300,S_CHAIR 680
dhaka>mohanganj|777|AC_B 901,F_BERTH 620,S_CHAIR 250,SHOVAN 205
dhaka>mohanganj|789|AC_S 570,SNIGDHA 472,S_CHAIR 250
dhaka>noakhali|712|SNIGDHA 644,S_CHAIR 335
dhaka>pabna|807|AC_S 978,SNIGDHA 817,S_CHAIR 425
dhaka>panchagarh|757,793|AC_B 2598,SNIGDHA 1421,S_CHAIR 740
dhaka>panchagarh|705|AC_S 1702,SNIGDHA 1421,S_CHAIR 740
dhaka>rajshahi|759|AC_B 1597,SNIGDHA 863,S_CHAIR 450
dhaka>rajshahi|753,769|AC_S 1035,SNIGDHA 863,S_CHAIR 450
dhaka>rajshahi|791|AC_S 1139,SNIGDHA 949,S_CHAIR 495
dhaka>rajshahi|755|AC_S 1340,S_CHAIR 585
dhaka>rangpur|771|AC_S 1559,SNIGDHA 1300,S_CHAIR 680
dhaka>santahar|751,757,793|AC_B 1678,SNIGDHA 909,S_CHAIR 475
dhaka>santahar|705,765,771,809|AC_S 1087,SNIGDHA 909,S_CHAIR 475
dhaka>santahar|805|SNIGDHA 909,S_CHAIR 475
dhaka>sirajganj_bazar|776|F_SEAT 489,SHOVAN 265
dhaka>sylhet|739|AC_B 1465,SNIGDHA 788,S_CHAIR 410
dhaka>sylhet|709|AC_S 943,SNIGDHA 788,F_SEAT 633,S_CHAIR 410
dhaka>sylhet|717,773|AC_S 943,SNIGDHA 788,S_CHAIR 410
dhaka>tarakandi|735,745|F_SEAT 374,F_CHAIR 374,S_CHAIR 245,SHOVAN 205
dhaka>tarakandi|799|SNIGDHA 472,S_CHAIR 245
ishwardi>rohanpur|57|F_SEAT 225,S_CHAIR 145,SHOVAN 120
jamalpur_town>chattogram|786|AC_B 1925,SNIGDHA 1041,F_BERTH 1298,S_CHAIR 545
khulna>chilahati|747|AC_B 2028,SNIGDHA 1104,S_CHAIR 575
khulna>chilahati|727|AC_S 1323,SNIGDHA 1104,S_CHAIR 575
khulna>dhaka|725|AC_B 2201,SNIGDHA 1196,S_CHAIR 625
khulna>dhaka|763|AC_S 1559,SNIGDHA 1300,S_CHAIR 680
khulna>rajshahi|761|AC_S 828,S_CHAIR 360
khulna>rajshahi|715|SNIGDHA 690,F_SEAT 552,S_CHAIR 360
kishoreganj>dhaka|782|AC_S 414,SNIGDHA 345,S_CHAIR 180
kishoreganj>dhaka|738,750|F_SEAT 276,F_CHAIR 276,S_CHAIR 180,SHOVAN 150
kurigram>dhaka|772|AC_B 2385,SNIGDHA 1300,S_CHAIR 680
kurigram>dhaka|798|AC_S 1570,SNIGDHA 1311,S_CHAIR 685
lalmonirhat>burimari|713,809|S_CHAIR 100
lalmonirhat>dhaka|810|AC_B 2385,SNIGDHA 1300,S_CHAIR 680
lalmonirhat>dhaka|752|AC_S 1559,SNIGDHA 1300,S_CHAIR 680
mohanganj>dhaka|790|AC_B 901,SNIGDHA 472,S_CHAIR 250
mohanganj>dhaka|778|AC_S 570,F_SEAT 380,S_CHAIR 250,SHOVAN 205
noakhali>dhaka|711|SNIGDHA 644,S_CHAIR 335
pabna>dhaka|808|AC_S 978,SNIGDHA 817,S_CHAIR 425
pabna>rajshahi|779|F_SEAT 156,S_CHAIR 100,SHOVAN 85
panchagarh>dhaka|706|AC_B 2598,SNIGDHA 1421,S_CHAIR 740
panchagarh>dhaka|758,794|AC_S 1702,SNIGDHA 1421,S_CHAIR 740
panchagarh>rajshahi|804|AC_S 903,S_CHAIR 395
panchagarh>santahar|706|AC_B 976,SNIGDHA 518,S_CHAIR 270
panchagarh>santahar|758,794|AC_S 621,SNIGDHA 518,S_CHAIR 270
panchagarh>santahar|804|AC_S 621,S_CHAIR 270
panchagarh>santahar|768|F_SEAT 621,S_CHAIR 405,SHOVAN 340
parbatipur>panchagarh|757,793|AC_B 585,SNIGDHA 299,S_CHAIR 155
parbatipur>panchagarh|803|AC_B 585,S_CHAIR 155
parbatipur>panchagarh|705|AC_S 357,SNIGDHA 299,S_CHAIR 155
parbatipur>panchagarh|41|SHOVAN 130
parbatipur>panchagarh|767|S_CHAIR 155,SHOVAN 130
poradaha>rajbari|725,795|SNIGDHA 161,S_CHAIR 85
poradaha>rajbari|756|S_CHAIR 85
rajbari>bhanga|756,795|S_CHAIR 75
rajshahi>chapainawabganj|791|AC_S 161,SNIGDHA 138,S_CHAIR 75
rajshahi>chapainawabganj|779|F_SEAT 104,S_CHAIR 65,SHOVAN 55
rajshahi>chilahati|733|AC_S 725,S_CHAIR 315
rajshahi>chilahati|731|S_CHAIR 315
rajshahi>dhaka|770|AC_B 1597,SNIGDHA 863,S_CHAIR 450
rajshahi>dhaka|754,760|AC_S 1035,SNIGDHA 863,S_CHAIR 450
rajshahi>dhaka|792|AC_S 1139,SNIGDHA 949,S_CHAIR 495
rajshahi>dhaka|756|AC_S 1340,S_CHAIR 585
rajshahi>dhalarchar|780|F_SEAT 248,S_CHAIR 165,SHOVAN 135
rajshahi>khulna|762|AC_S 828,S_CHAIR 360
rajshahi>khulna|716|SNIGDHA 690,F_SEAT 552,S_CHAIR 360
rajshahi>panchagarh|803|AC_B 1402,S_CHAIR 395
rajshahi>rohanpur|57,77|F_SEAT 115,S_CHAIR 75,SHOVAN 65
rangpur>dhaka|772|AC_B 2385,SNIGDHA 1300,S_CHAIR 680
rangpur>dhaka|798|AC_S 1449,SNIGDHA 1208,S_CHAIR 630
santahar>burimari|713,809|S_CHAIR 305
santahar>dhaka|706,772|AC_B 1678,SNIGDHA 909,S_CHAIR 475
santahar>dhaka|752,758,794,806|AC_S 1087,SNIGDHA 909,S_CHAIR 475
santahar>dhaka|810|SNIGDHA 909,S_CHAIR 475
santahar>panchagarh|803|AC_B 873,S_CHAIR 270
santahar>panchagarh|757,793|AC_B 976,SNIGDHA 518,S_CHAIR 270
santahar>panchagarh|705|AC_S 621,SNIGDHA 518,S_CHAIR 270
santahar>panchagarh|767|F_SEAT 621,S_CHAIR 405,SHOVAN 340
sirajganj_bazar>dhaka|775|F_SEAT 489,SHOVAN 265
sylhet>chattogram|724|AC_B 1678,SNIGDHA 909,S_CHAIR 475
sylhet>chattogram|720|AC_S 1087,SNIGDHA 909,S_CHAIR 475
sylhet>dhaka|740|AC_B 1465,SNIGDHA 788,S_CHAIR 410
sylhet>dhaka|710|AC_S 943,SNIGDHA 788,F_SEAT 633,S_CHAIR 410
sylhet>dhaka|718,774|AC_S 943,SNIGDHA 788,S_CHAIR 410
tarakandi>dhaka|736,746|F_SEAT 374,F_CHAIR 374,S_CHAIR 245,SHOVAN 205
tarakandi>dhaka|800|SNIGDHA 472,S_CHAIR 245`;
