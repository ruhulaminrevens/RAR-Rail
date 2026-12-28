/**
 * Stations and stop times as the official portal lists them (eticket.railway.gov.bd, Train Information), read on
 * 2026-12-28. The Worker compares every train with the portal each day; what changed since is laid over this table.
 * Out-of-order shuttle stops and obvious typing slips on the portal were left out. Distances are approximate and
 * only feed fare estimates.
 */

/** id | portal name | English | Bangla | zone | other names */
export const MORE_STATIONS = `
aditmari|Aditmari|Aditmari|আদিতমারী|west|
ahsanganj|Ahsanganj|Ahsanganj|আহসানগঞ্জ|west|atrai,আত্রাই
akhanagar|Akhanagar|Akhanagar|আখানগর|west|
amirabad|Amirabad|Amirabad|আমিরাবাদ|west|
amnura_bypass|Amnura_Bypass|Amnura Bypass|আমনুরা বাইপাস|west|
amnura_junction|Amnura_Junction|Amnura Junction|আমনুরা জংশন|west|
arani|Arani|Arani|আড়ানী|west|
arkandi|Arkandi|Arkandi|আড়কান্দি|west|
atharabari|Atharabari|Atharabari|আঠারবাড়ি|east|
azampur|Azampur|Azampur|আজমপুর|east|
azim_nagar|Azim Nagar|Azim Nagar|আজিমনগর|west|lalpur
badarganj|Badarganj|Badarganj|বদরগঞ্জ|west|
badherhat|Badherhat|Badherhat|বাঁধেরহাট|west|
badiakhali|Badiakhali|Badiakhali|বাদিয়াখালী|west|
baharpur|Baharpur|Baharpur|বহরপুর|west|
bajra|Bajra|Bajra|বজরা|east|
bakhunda|Bakhunda|Bakhunda|বাখুণ্ডা|west|
bamondanga|Bamondanga|Bamondanga|বামনডাঙ্গা|west|sundarganj
banani|Banani|Banani|বনানী|east|
baramchal|Baramchal|Baramchal|বরমচাল|east|
barhatta|Barhatta|Barhatta|বারহাট্টা|east|
barkhata|Barkhata|Barkhata|বড়খাতা|west|
basantapur|Basantapur|Basantapur|বসন্তপুর|west|
baspur|Baspur|Baspur|ব্যাসপুর|west|byaspur
baura|Baura|Baura|বাউরা|west|
belgachi|Belgachi|Belgachi|বেলগাছি|west|
bhanga_junction|Bhanga_Junction|Bhanga Junction|ভাঙ্গা জংশন|west|
bhanugach|Bhanugach|Bhanugach|ভানুগাছ|east|kamalganj,কমলগঞ্জ
bhatiapara_ghat|Bhatiapara_Ghat|Bhatiapara Ghat|ভাটিয়াপাড়া ঘাট|west|vatiapara
bhatiary|Bhatiary|Bhatiary|ভাটিয়ারী|east|
bhomradah|Bhomradah|Bhomradah|ভোমরাদহ|west|
bhotmari|Bhotmari|Bhotmari|ভোটমারী|west|
bhuapur|Bhuapur|Bhuapur|ভূঞাপুর|east|
bidyaganj|Bidyaganj|Bidyaganj|বিদ্যাগঞ্জ|east|
birol|Birol|Birol|বিরল|west|
boalmari_bazar|Boalmari_Bazar|Boalmari Bazar|বোয়ালমারী বাজার|west|
bolakhal|Bolakhal|Bolakhal|বলাখাল|east|
bonomalipur|Bonomalipur (Narail)|Bonomalipur|বনমালীপুর|west|banamalipur
boral_bridge|Boral_Bridge|Boral Bridge|বড়াল ব্রিজ|west|bhangura,ভাঙ্গুড়া
borashi|Borashi|Borashi|বোড়াশী|west|
chakaria|Chakaria|Chakaria|চকরিয়া|east|
chandpur_court|Chandpur_Court|Chandpur Court|চাঁদপুর কোর্ট|east|
chandradighalia|Chandradighalia|Chandradighalia|চন্দ্রদিঘলিয়া|west|
chapta|Chapta|Chapta|চাপতা|west|
chirirbandar|Chirirbandar|Chirirbandar|চিরিরবন্দর|west|
chitoshi_road|Chitoshi_Road|Chitoshi Road|চিতোষী রোড|east|
chobbishnagar|Chobbishnagar|Chobbishnagar|চব্বিশনগর|west|
choraikol|Choraikol|Choraikol|চড়াইকোল|west|
choto_bahirbag|Choto Bahirbag|Choto Bahirbag|ছোট বাহিরবাগ|west|
chulkati_bazar|Chulkati_Bazar|Chulkati Bazar|চুলকাঠি বাজার|west|
dashuria|Dashuria|Dashuria|দাশুড়িয়া|west|
daulatpur|Daulatpur|Daulatpur|দৌলতপুর|west|
dhaka_cantonment|Dhaka_Cantonment|Dhaka Cantonment|ঢাকা ক্যান্টনমেন্ট|east|cantonment
dhalarchar|Dhalarchar|Dhalarchar|ঢালারচর|west|
dohazari|Dohazari|Dohazari|দোহাজারী|east|
dublia|Dublia|Dublia|দুবলিয়া|west|
dulahazara|Dulahazara|Dulahazara|ডুলাহাজারা|east|
gachihata|Gachihata|Gachihata|গচিহাটা|east|
ghorakhali|Ghorakhali|Ghorakhali|ঘোড়াখালী|west|
goalanda_bazar|Goalanda_Bazar|Goalanda Bazar|গোয়ালন্দ বাজার|west|goalando
goalanda_ghat|Goalanda_Ghat|Goalanda Ghat|গোয়ালন্দ ঘাট|west|goalando,daulatdia,দৌলতদিয়া
gobra|Gobra|Gobra|গোবরা|west|
golabari|Golabari|Golabari|গোলাবাড়ি|west|
gomdandi|GOMDANDI|Gomdandi|গোমদণ্ডী|east|boalkhali,বোয়ালখালী
gopalganj|Gopalganj|Gopalganj|গোপালগঞ্জ|west|
gunabati|Gunabati|Gunabati|গুণবতী|east|
hajiganj|Hajiganj|Hajiganj|হাজীগঞ্জ|east|
harashpur|Harashpur|Harashpur|হরষপুর|east|
harbang|HARBANG|Harbang|হারবাং|east|
hasanpur|Hasanpur|Hasanpur|হাসানপুর|east|
hatibandha|Hatibandha|Hatibandha|হাতীবান্ধা|west|
hemnagar|Hemnagar|Hemnagar|হেমনগর|east|
hi_tech_city|Hi-Tech City|Hi-Tech City|হাই-টেক সিটি|west|kaliakoir,কালিয়াকৈর
hili|Hili|Hili|হিলি|west|
islamabad|ISLAMABAD|Islamabad (Cox's Bazar)|ইসলামাবাদ (কক্সবাজার)|east|eidgaon,ঈদগাঁও
jaforshahi|Jaforshahi|Jaforshahi|জাফরশাহী|east|
jagannathgonj_bazar|Jagannathgonj_Bazar|Jagannathgonj Bazar|জগন্নাথগঞ্জ বাজার|east|
jagati|Jagati|Jagati|জগতি|west|
jamalganj|Jamalganj|Jamalganj|জামালগঞ্জ|west|
jamtail|Jamtail|Jamtail|জামতৈল|west|jamtoil,kamarkhanda,কামারখন্দ
janali_hat|Janali_Hat|Janali Hat|জানালী হাট|east|
jhikargacha|Jhikargacha|Jhikargacha|ঝিকরগাছা|west|
kakonhat|Kakonhat|Kakonhat|কাঁকনহাট|west|
kalukhali|Kalukhali|Kalukhali|কালুখালী|west|
kanchan_junction|Kanchan_Junction|Kanchan Junction|কাঞ্চন জংশন|west|
kankina|Kankina|Kakina|কাকিনা|west|kankina
kaoraid|Kaoraid|Kaoraid|কাওরাইদ|east|
kashinathpur|Kashinathpur|Kashinathpur|কাশিনাথপুর|west|
katakhali|Katakhali|Katakhali|কাটাখালী|west|
kawgaon|Kawgaon|Kawgaon|কাউগাঁও|west|
kendua_bazar|Kendua_Bazar|Kendua Bazar|কেন্দুয়া বাজার|east|
keraniganj|Keraniganj|Keraniganj|কেরানীগঞ্জ|west|
khankhanapur|Khankhanapur|Khankhanapur|খানখানাপুর|west|
khoksha|Khoksha|Khoksha|খোকসা|west|
kholahati|Kholahati|Kholahati|খোলাহাটি|west|
kismat|Kismat|Kismat|কিসমত|west|
kuliarchar|Kuliarchar|Kuliarchar|কুলিয়ারচর|east|
kumarkhali|Kumarkhali|Kumarkhali|কুমারখালী|west|
kumira|Kumira|Kumira|কুমিরা|east|
kushtia|Kushtia|Kushtia|কুষ্টিয়া|west|
lohagara|LOHAGARA|Lohagara (Chattogram)|লোহাগাড়া (চট্টগ্রাম)|east|
lohagora|Lohagora|Lohagora (Narail)|লোহাগড়া (নড়াইল)|west|
lokmanpur|Lokmanpur|Lokmanpur|লোকমানপুর|west|
lolitnagar|Lolitnagar|Lolitnagar|ললিতনগর|west|
machpara|Machpara|Machpara|মাছপাড়া|west|
madhnagar|Madhnagar|Madhnagar|মাধনগর|west|
madhukhali|Madhukhali|Madhukhali|মধুখালী|west|
mahendranagar|Mahendranagar|Mahendranagar|মহেন্দ্রনগর|west|
maheshpur|Maheshpur|Maheshpur|মহেশপুর|west|
mahimaganj|Mahimaganj|Mahimaganj|মহিমাগঞ্জ|west|
maijgaon|Maijgaon|Maijgaon|মাইজগাঁও|east|fenchuganj,ফেঞ্চুগঞ্জ
majhgram|Majhgram|Majhgram|মাঝগ্রাম|west|
manikkhali|Manikkhali|Manikkhali|মানিকখালী|east|
manmathapur|Manmathapur|Manmathapur|মন্মথপুর|west|
meher|Meher|Meher|মেহের|east|
melandah_bazar|Melandah_Bazar|Melandah Bazar|মেলান্দহ বাজার|east|
methikanda|Methikanda|Methikanda|মেথিকান্দা|east|raipura,রায়পুরা
mirbagh|Mirbagh|Mirbagh|মীরবাগ|west|
mirpur|Mirpur|Mirpur (Kushtia)|মিরপুর (কুষ্টিয়া)|west|
mirzapur|Mirzapur|Mirzapur|মির্জাপুর|west|
modhu_road|Modhu_Road|Modhu Road|মধু রোড|east|
mohammad_nagar|Mohammad Nagar|Mohammad Nagar|মোহাম্মদ নগর|west|
mongalpur|Mongalpur|Mongalpur|মঙ্গলপুর|west|
mongla|Mongla|Mongla|মোংলা|west|
montola|Montola|Montola|মনতলা|east|
mubarakganj|Mubarakganj|Mubarakganj|মোবারকগঞ্জ|west|kaliganj,কালীগঞ্জ
muksudpur|Muksudpur|Muksudpur|মুকসুদপুর|west|
mukundapur|Mukundapur|Mukundapur|মুকুন্দপুর|east|
muladhuli|Muladhuli|Muladuli|মুলাডুলি|west|muladhuli
nachole|Nachole|Nachole|নাচোল|west|
nagarkanda|Nagarkanda|Nagarkanda|নগরকান্দা|west|
naliagram|Naliagram|Naliagram|নলিয়াগ্রাম|west|
nandangachi|Nandangachi|Nandangachi|নন্দনগাছী|west|
nandina|Nandina|Nandina|নান্দিনা|east|
nangolkot|Nangolkot|Nangolkot|নাঙ্গলকোট|east|
narayanganj|Narayanganj|Narayanganj|নারায়ণগঞ্জ|east|
narundi|Narundi|Narundi|নরুন্দি|east|
natherpetua|Natherpetua|Natherpetua|নাথেরপেটুয়া|east|
nayaniburuj|Nayaniburuj|Nayaniburuj|নয়নিবুরুজ|west|
nayapara|Nayapara|Nayapara|নয়াপাড়া|east|
nijampur|Nijampur|Nijampur|নিজামপুর|west|
pabna|Pabna|Pabna|পাবনা|west|
pachuria|Pachuria|Pachuria|পাঁচুরিয়া|west|
padmabila|Padmabila|Padmabila|পদ্মবিলা|west|
padma|Padma|Padma|পদ্মা|west|
pahartali|Pahartali|Pahartali|পাহাড়তলী|east|
paksey|Paksey|Paksey|পাকশী|west|
panchbibi|Panchbibi|Panchbibi|পাঁচবিবি|west|
patiya|Patiya|Patiya|পটিয়া|east|
phultala|Phultala|Phultala|ফুলতলা|west|
pirgacha|Pirgacha|Pirgacha|পীরগাছা|west|
piyarpur|Piyarpur|Piyarpur|পিয়ারপুর|east|
pukuria|Pukuria|Pukuria|পুকুরিয়া|west|
quasba|Quasba|Kasba|কসবা|east|quasba
raghabpur|Raghabpur|Raghabpur|রাঘবপুর|west|
rajshahi_court|Rajshahi_Court|Rajshahi Court|রাজশাহী কোর্ট|west|
ramdia|Ramdia|Ramdia|রামদিয়া|west|
ramu|Ramu|Ramu|রামু|east|
rohanpur|Rohanpur|Rohanpur|রহনপুর|west|gomastapur
ruhia|Ruhia|Ruhia|রুহিয়া|west|
safdarpur|Safdarpur|Safdarpur|সাফদারপুর|west|
sahasrail|Sahasrail|Sahasrail|সহস্রাইল|west|
sararchar|Sararchar|Sararchar|সরারচর|east|
sardah_road|Sardah_Road|Sardah Road|সারদা রোড|west|
satair|Satair|Satair|সাতৈর|west|
sathia_rajapur|Sathia_Rajapur|Sathia Rajapur|সাঁথিয়া রাজাপুর|west|
satkania|Satkania|Satkania|সাতকানিয়া|east|
setabganj|Setabganj|Setabganj|সেতাবগঞ্জ|west|
shahaji_bazar|Shahaji_Bazar|Shahaji Bazar|শাহজিবাজার|east|
shahrasti|Shahrasti|Shahrasti|শাহরাস্তি|east|
shahtali|Shahtali|Shahtali|শাহতলী|east|
shamshernagar|Shamshernagar|Shamshernagar|শমশেরনগর|east|
shashidal|Shashidal|Shashidal|শশীদল|east|
shibchar|Shibchar|Shibchar|শিবচর|west|
shibganj|Shibganj|Shibganj|শিবগঞ্জ|west|
sholoshohor|Sholoshohor|Sholoshohor|ষোলশহর|east|
shyamgonj|Shyamgonj|Shyamgonj|শ্যামগঞ্জ|east|
shyampur|Shyampur|Shyampur|শ্যামপুর|west|
singia|Singia|Singia|সিঙ্গিয়া|west|
sirajganj_bazar|Sirajganj_Bazar|Sirajganj Bazar|সিরাজগঞ্জ বাজার|west|
sirajganjraipur|Sirajganjraipur|Sirajganj Raipur|সিরাজগঞ্জ রায়পুর|west|
sitlai|Sitlai|Sitlai|শীতলাই|west|
sonaimuri|Sonaimuri|Sonaimuri|সোনাইমুড়ী|east|
sonatola|Sonatola|Sonatola|সোনাতলা|west|
soydabad|SOYDABAD|Saydabad (Sirajganj)|সায়দাবাদ (সিরাজগঞ্জ)|west|soydabad,sayedabad
sreenagar|Sreenagar|Sreenagar|শ্রীনগর|west|munshiganj,মুন্সিগঞ্জ
sultanpur|Sultanpur|Sultanpur|সুলতানপুর|west|
surjanagar|Surjanagar|Surjanagar|সূর্যনগর|west|
talma|Talma|Talma|তালমা|west|
talora|Talora|Talora|তালোড়া|west|
tantibandha|Tantibandha|Tantibandha|তাঁতিবন্ধ|west|
tebunia|Tebunia|Tebunia|টেবুনিয়া|west|
teesta_junction|Teesta_Junction|Teesta Junction|তিস্তা জংশন|west|tista
thakrokona|Thakrokona|Thakrokona|ঠাকুরাকোণা|east|
tongi|Tongi|Tongi|টঙ্গী|east|
tushbhandar|Tushbhandar|Tushbhandar|তুষভাণ্ডার|west|`;

/** number | off day (0 = Sunday, - = runs daily) | station arrival departure km, in travel order */
export const TIMETABLE = `
41|-|parbatipur - 0740 0,manmathapur 0750 0750 6,chirirbandar 0802 0805 14,kawgaon 0814 0814 22,dinajpur 0826 0836 29,kanchan_junction 0842 0842 32,mongalpur 0900 0900 44,setabganj 0935 0937 56,sultanpur 0946 0946 62,pirganj 1000 1020 69,bhomradah 1030 1030 77,shibganj 1041 1041 85,thakurgaon_road 1051 1056 90,akhanagar 1105 1105 98,ruhia 1117 1119 106,kismat 1128 1128 113,nayaniburuj 1139 1139 121,panchagarh 1200 - 128
42|-|panchagarh - 1530 0,nayaniburuj 1539 1539 7,kismat 1550 1550 15,ruhia 1601 1603 22,akhanagar 1612 1612 30,thakurgaon_road 1623 1626 37,shibganj 1634 1634 43,bhomradah 1645 1645 51,pirganj 1657 1700 59,sultanpur 1709 1709 65,setabganj 1719 1721 72,mongalpur 1734 1734 83,kanchan_junction 1752 1752 95,dinajpur 1800 1810 98,kawgaon 1821 1821 106,chirirbandar 1834 1845 113,manmathapur 1854 1854 121,parbatipur 1915 - 128
57|3|ishwardi - 0700 0,azim_nagar 0713 0715 11,abdulpur 0724 0745 18,lokmanpur 0752 0752 23,arani 0801 0801 28,nandangachi 0825 0825 37,sardah_road 0835 0837 43,rajshahi 0900 0910 59,rajshahi_court 0920 0920 64,kakonhat 0954 0954 81,lolitnagar 1006 1006 88,amnura_junction 1019 1019 96,nachole 1036 1038 108,rohanpur 1110 - 122
58|3|rohanpur - 1710 0,nachole 1723 1725 14,amnura_junction 1738 1738 26,lolitnagar 1751 1751 34,kakonhat 1801 1801 41,rajshahi 1840 1900 62,sardah_road 1917 1927 79,nandangachi 1935 1935 84,arani 1943 1943 93,lokmanpur 1952 1952 99,abdulpur 2002 2004 104,azim_nagar 2013 2015 111,ishwardi 2040 - 122
61|-|lalmonirhat - 0630 0,mahendranagar 0638 0640 4,teesta_junction 0650 0700 12,kaunia 0706 0709 16,mirbagh 0719 0721 23,rangpur 0733 0738 33,shyampur 0753 0755 46,badarganj 0800 0807 55,kholahati 0819 0821 63,parbatipur 0835 0855 71,chirirbandar 0923 0925 85,dinajpur 0945 1010 100,birol 1030 - 110
62|-|birol - 1050 0,dinajpur 1103 1108 10,chirirbandar 1130 1132 25,parbatipur 1200 1225 39,kholahati 1235 1237 47,badarganj 1247 1249 55,shyampur 1303 1305 65,rangpur 1320 1327 77,mirbagh 1339 1353 87,kaunia 1404 1407 94,teesta_junction 1413 1425 98,mahendranagar 1432 1435 106,lalmonirhat 1450 - 110
65|-|lalmonirhat - 0810 0,aditmari 0828 0830 11,kankina 0847 0849 23,tushbhandar 0855 0857 28,bhotmari 0907 0909 35,hatibandha 0924 0928 48,barkhata 0939 0941 56,baura 0949 0951 64,patgram 1008 1010 82,burimari 1025 - 93
66|-|burimari - 1045 0,patgram 1057 1059 11,baura 1114 1116 29,barkhata 1124 1126 37,hatibandha 1137 1140 46,bhotmari 1157 1159 58,tushbhandar 1209 1211 66,kankina 1217 1219 70,aditmari 1236 1238 82,lalmonirhat 1255 - 93
77|3|rajshahi - 1500 0,kakonhat 1526 1526 22,lolitnagar 1536 1536 29,amnura_junction 1549 1549 37,nachole 1605 1607 49,rohanpur 1630 - 62
78|3|rohanpur - 1220 0,nachole 1238 1240 14,amnura_junction 1256 1256 26,lolitnagar 1311 1311 34,kakonhat 1321 1321 41,rajshahi_court 1344 1344 58,rajshahi 1400 - 62
101|-|rajbari - 0700 0,pachuria 0709 0711 8,khankhanapur 0719 0721 13,basantapur 0728 0730 17,amirabad 0736 0738 21,faridpur 0751 0754 32,bakhunda 0804 0806 39,talma 0815 0817 47,pukuria 0828 0830 57,bhanga 0845 - 63
102|-|bhanga - 0925 0,pukuria 0933 0935 6,talma 0947 0949 16,bakhunda 0958 1000 24,faridpur 1009 1011 31,amirabad 1023 1025 42,basantapur 1031 1033 46,khankhanapur 1040 1042 50,pachuria 1050 1052 55,rajbari 1101 1111 63,kalukhali 1145 - 80
103|-|kalukhali - 1210 0,ramdia 1220 1222 8,baharpur 1229 1231 14,arkandi 1239 1241 20,naliagram 1248 1250 26,madhukhali 1258 1300 32,ghorakhali 1308 1310 38,satair 1321 1323 45,boalmari_bazar 1330 1332 51,sahasrail 1342 1344 57,bonomalipur 1351 1353 62,baspur 1359 1401 67,kashiani 1409 1412 72,bhatiapara_ghat 1425 - 75
104|-|bhatiapara_ghat - 1450 0,kashiani 1456 1459 3,baspur 1507 1509 8,bonomalipur 1515 1517 13,sahasrail 1524 1526 18,boalmari_bazar 1536 1538 24,satair 1545 1547 30,ghorakhali 1557 1600 37,madhukhali 1608 1610 43,naliagram 1618 1620 49,arkandi 1627 1629 55,baharpur 1637 1639 61,ramdia 1646 1648 67,kalukhali 1700 - 75
105|-|kalukhali - 1730 0,rajbari 1800 1810 17,pachuria 1819 1821 25,khankhanapur 1829 1831 30,basantapur 1838 1840 34,amirabad 1846 1848 38,faridpur 1900 1903 49,bakhunda 1912 1914 56,talma 1922 1924 64,pukuria 1935 1937 74,bhanga 1950 - 80
106|-|bhanga - 2015 0,pukuria 2023 2025 6,talma 2036 2038 16,bakhunda 2046 2048 24,faridpur 2058 2101 31,amirabad 2113 2115 42,basantapur 2121 2123 46,khankhanapur 2130 2132 50,pachuria 2140 2142 55,rajbari 2200 - 63
110|4|chapainawabganj - 1415 0,amnura_bypass 1432 1435 14,lolitnagar 1445 1447 23,kakonhat 1455 1457 30,rajshahi 1540 - 52
125|-|rajshahi - 0610 0,sitlai 0631 0642 11,chobbishnagar 0651 0653 17,kakonhat 0705 0720 22,lolitnagar 0730 0732 29,amnura_junction 0743 0748 37,nijampur 0757 0759 44,nachole 0806 0808 49,golabari 0817 0819 55,rohanpur 0830 - 62
126|-|rohanpur - 1930 0,golabari 1943 1945 7,nachole 1955 1957 14,nijampur 2005 2007 18,amnura_junction 2020 2030 26,rajshahi 2150 - 62
127|-|rajshahi - 1300 0,rajshahi_court 1310 1312 4,sitlai 1325 1341 11,chobbishnagar 1351 1353 17,kakonhat 1403 1405 22,lolitnagar 1415 1417 29,chapainawabganj 1500 - 50
128|-|chapainawabganj - 1015 0,lolitnagar 1044 1046 21,kakonhat 1056 1108 28,chobbishnagar 1116 1118 33,sitlai 1128 1130 39,rajshahi_court 1140 1140 46,rajshahi 1200 - 50
135|6|gopalganj - 1915 0,kashiani 1956 1959 32,maheshpur 2007 2009 40,muksudpur 2018 2018 48,nagarkanda 2024 2026 58,bhanga_junction 2037 2040 69,shibchar 2051 2055 82,mawa 2116 2118 107,sreenagar 2124 2126 111,keraniganj 2142 2145 129,dhaka 2225 - 143
136|6|dhaka - 1530 0,keraniganj 1550 1552 14,sreenagar 1608 1610 32,mawa 1616 1618 36,shibchar 1638 1640 61,bhanga_junction 1656 1659 74,nagarkanda 1710 1712 85,muksudpur 1720 1726 95,maheshpur 1735 1737 103,kashiani 1753 1753 111,gopalganj 1845 - 143
137|-|rajbari - 0615 0,pachuria 0625 0627 8,goalanda_bazar 0638 0640 14,goalanda_ghat 0700 - 19
138|-|goalanda_ghat - 0730 0,goalanda_bazar 0745 0747 5,pachuria 0757 0800 11,rajbari 0810 0815 19,surjanagar 0823 0825 24,belgachi 0834 0836 30,kalukhali 0846 0849 36,pangsha 0900 0902 43,machpara 0911 0913 50,khoksha 0922 1006 56,kumarkhali 1017 1019 63,choraikol 1026 1028 68,kushtia 1039 1041 75,kushtia_court 1046 1049 77,jagati 1056 1058 81,poradaha 1115 - 88
139|-|poradaha - 1200 0,jagati 1209 1211 7,kushtia_court 1218 1223 11,kushtia 1229 1232 13,choraikol 1243 1246 20,kumarkhali 1253 1255 25,khoksha 1306 1309 32,machpara 1319 1321 38,pangsha 1330 1332 45,kalukhali 1343 1348 52,belgachi 1358 1400 58,surjanagar 1410 1412 64,rajbari 1425 1445 69,pachuria 1455 1457 77,goalanda_bazar 1513 1516 83,goalanda_ghat 1530 - 88
140|-|goalanda_ghat - 1550 0,goalanda_bazar 1600 1603 5,pachuria 1618 1620 11,rajbari 1630 1635 19,surjanagar 1643 1645 24,belgachi 1653 1655 30,kalukhali 1705 1714 36,pangsha 1725 1727 43,machpara 1736 1738 50,khoksha 1747 1749 56,kumarkhali 1759 1801 63,choraikol 1808 1818 68,kushtia 1829 1831 75,kushtia_court 1837 1840 77,jagati 1848 1850 81,poradaha 1915 - 88
141|-|poradaha - 2000 0,jagati 2009 2011 7,kushtia_court 2019 2021 11,kushtia 2027 2029 13,choraikol 2040 2042 20,kumarkhali 2049 2051 25,khoksha 2101 2103 32,machpara 2112 2114 38,pangsha 2123 2125 45,kalukhali 2135 2137 52,belgachi 2147 2150 58,surjanagar 2158 2200 64,rajbari 2220 - 69
701|1|chattogram - 0700 0,dhaka 1155 - 307
702|1|dhaka - 1630 0,biman_bandar 1653 1658 17,chattogram 2125 - 307
703|-|chattogram - 1500 0,feni 1620 1622 89,gunabati 1636 1638 103,laksam 1704 1706 129,cumilla 1727 1729 153,akhaura 1820 1823 200,brahmanbaria 1841 1845 216,bhairab_bazar 1905 1908 232,narsingdi 1936 1938 263,dhaka 2045 - 319
704|-|dhaka - 0745 0,biman_bandar 0807 0812 17,narsingdi 0851 0853 56,bhairab_bazar 0916 0919 86,brahmanbaria 0940 0943 103,akhaura 1005 1008 119,quasba 1023 1025 134,cumilla 1051 1053 166,laksam 1115 1117 190,gunabati 1143 1145 216,feni 1200 1202 230,chattogram 1335 - 319
705|-|dhaka - 1015 0,biman_bandar 1038 1043 17,joydebpur 1106 1109 33,tangail 1203 1205 96,ibrahimabad 1225 1227 117,sh_m_mansur_ali 1243 1245 131,ullapara 1301 1304 149,ishwardi_bypass 1409 1411 207,natore 1453 1457 237,santahar 1600 1605 280,akkelpur 1625 1627 298,joypurhat 1650 1653 313,panchbibi 1712 1714 323,birampur 1734 1737 346,fulbari 1748 1751 357,parbatipur 1815 1825 375,chirirbandar 1840 1842 389,dinajpur 1900 1905 404,setabganj 1935 1937 433,pirganj 1951 1953 446,thakurgaon_road 2015 2018 468,ruhia 2033 2035 483,kismat 2042 2044 490,panchagarh 2100 - 505
706|-|panchagarh - 2110 0,kismat 2125 2127 15,ruhia 2134 2136 22,thakurgaon_road 2151 2154 37,pirganj 2216 2218 59,setabganj 2232 2234 71,dinajpur 2305 2313 101,chirirbandar 2330 2332 116,parbatipur 2350 2355 130,fulbari 0028 0031 148,birampur 0042 0045 159,panchbibi 0105 0107 182,joypurhat 0118 0121 192,akkelpur 0135 0137 207,santahar 0155 0200 224,natore 0241 0244 268,ullapara 0412 0415 354,ibrahimabad 0450 0452 387,tangail 0512 0514 408,joydebpur 0618 0621 471,dhaka 0720 - 503
707|1|dhaka - 0730 0,biman_bandar 0753 0758 17,joydebpur 0823 0826 33,gafargaon 0944 0947 84,mymensingh 1032 1035 122,piyarpur 1103 1105 148,jamalpur_town 1136 1140 175,melandah_bazar 1156 1158 188,islampur_bazar 1216 1218 201,dewanganj_bazar 1250 - 210
708|1|dewanganj_bazar - 1500 0,islampur_bazar 1514 1516 9,melandah_bazar 1531 1533 22,jamalpur_town 1551 1556 35,piyarpur 1626 1628 62,mymensingh 1703 1706 88,gafargaon 1752 1754 126,joydebpur 1916 1918 177,biman_bandar 1947 1947 193,dhaka 2030 - 210
709|1|dhaka - 0630 0,biman_bandar 0653 0658 17,bhairab_bazar 0803 0806 86,brahmanbaria 0826 0829 103,azampur 0850 0852 122,nayapara 0930 0932 157,shaistaganj 0952 0955 175,sreemangal 1032 1035 206,bhanugach 1054 1056 218,kulaura 1125 1128 247,maijgaon 1155 1157 270,sylhet 1300 - 294
710|1|sylhet - 1600 0,maijgaon 1639 1641 24,kulaura 1706 1709 47,bhanugach 1739 1741 75,sreemangal 1759 1802 88,shaistaganj 1846 1849 119,nayapara 1910 1912 136,azampur 2005 2007 172,brahmanbaria 2030 2034 190,bhairab_bazar 2055 2058 207,biman_bandar 2212 2212 277,dhaka 2240 - 294
711|4|noakhali - 0600 0,maijdee_court 0607 0609 4,chowmuhani 0623 0625 13,bajra 0634 0636 19,sonaimuri 0645 0647 24,natherpetua 0700 0702 33,laksam 0725 0730 49,cumilla 0752 0754 73,quasba 0824 0826 105,akhaura 0850 0853 120,brahmanbaria 0911 0915 136,ashuganj 0930 0932 150,narsingdi 1005 1007 183,biman_bandar 1047 1047 222,dhaka 1120 - 239
712|3|dhaka - 1510 0,biman_bandar 1533 1538 17,narsingdi 1617 1620 56,bhairab_bazar 1650 1653 86,ashuganj 1700 1703 89,brahmanbaria 1717 1721 103,akhaura 1747 1750 119,quasba 1806 1808 134,cumilla 1838 1840 166,laksam 1903 1906 190,natherpetua 1928 1928 206,sonaimuri 1942 1942 215,bajra 1953 1953 220,chowmuhani 2004 2006 226,maijdee_court 2020 2020 235,noakhali 2040 - 239
713|3|santahar - 0925 0,bogura 1009 1019 40,sonatola 1051 1053 68,mahimaganj 1103 1105 75,bonarpara 1115 1120 83,gaibandha 1159 1204 102,bamondanga 1233 1235 127,pirgacha 1253 1255 141,kaunia 1312 1315 155,teesta_junction 1322 1322 159,lalmonirhat 1340 1350 171,aditmari 1405 1407 182,kankina 1425 1427 194,tushbhandar 1434 1436 198,hatibandha 1502 1504 218,barkhata 1516 1518 227,baura 1527 1527 235,patgram 1544 1547 253,burimari 1600 - 264
714|3|burimari - 1620 0,patgram 1633 1636 11,baura 1651 1651 29,barkhata 1702 1704 37,hatibandha 1716 1719 46,tushbhandar 1743 1745 66,kankina 1752 1754 70,aditmari 1808 1810 82,lalmonirhat 1825 1845 93,teesta_junction 1901 1901 105,kaunia 1910 1913 109,pirgacha 1928 1931 123,bamondanga 1948 1950 137,gaibandha 2020 2023 161,bonarpara 2045 2050 181,mahimaganj 2100 2102 189,sonatola 2111 2113 196,bogura 2145 2150 224,santahar 2240 - 264
715|5|khulna - 0645 0,noapara 0718 0720 29,jashore 0748 0751 55,mubarakganj 0818 0820 85,kotchandpur 0831 0833 96,safdarpur 0842 0842 104,darshana_halt 0902 0905 122,chuadanga 0924 0927 137,alamdanga 0942 0944 152,poradaha 1000 1003 168,mirpur 1013 1015 177,bheramara 1025 1027 187,paksey 1039 1041 195,ishwardi 1050 1110 203,azim_nagar 1122 1124 214,abdulpur 1145 1145 221,rajshahi 1220 - 262
716|5|rajshahi - 1430 0,azim_nagar 1516 1518 48,ishwardi 1530 1545 59,paksey 1555 1557 67,bheramara 1609 1612 75,mirpur 1622 1624 85,poradaha 1634 1637 94,alamdanga 1653 1655 110,chuadanga 1711 1714 125,darshana_halt 1734 1737 140,safdarpur 1755 1758 158,kotchandpur 1814 1816 166,mubarakganj 1828 1830 177,jashore 1905 1910 207,noapara 1938 1941 233,khulna 2025 - 262
717|2|dhaka - 1115 0,biman_bandar 1138 1143 17,ashuganj 1255 1257 89,brahmanbaria 1311 1315 103,azampur 1337 1339 122,mukundapur 1352 1354 131,harashpur 1404 1406 138,montola 1430 1433 145,nayapara 1447 1449 157,shahaji_bazar 1500 1502 165,shaistaganj 1521 1524 175,sreemangal 1601 1604 206,bhanugach 1623 1625 218,kulaura 1705 1709 247,maijgaon 1733 1735 270,sylhet 1900 - 294
718|4|sylhet - 1200 0,maijgaon 1248 1250 24,kulaura 1317 1320 47,bhanugach 1419 1421 75,sreemangal 1440 1445 88,shaistaganj 1522 1525 119,shahaji_bazar 1537 1539 128,nayapara 1550 1552 136,montola 1607 1609 149,harashpur 1618 1620 155,mukundapur 1630 1632 163,azampur 1646 1648 172,brahmanbaria 1709 1713 190,ashuganj 1728 1730 204,biman_bandar 1840 1840 277,dhaka 1915 - 294
719|1|chattogram - 0750 0,feni 0914 0916 89,nangolkot 0943 0945 116,laksam 1000 1003 129,cumilla 1026 1028 153,quasba 1058 1100 184,akhaura 1130 1135 200,harashpur 1205 1207 219,nayapara 1228 1230 238,shaistaganj 1250 1253 256,sreemangal 1330 1335 287,bhanugach 1355 1357 299,shamshernagar 1406 1408 306,kulaura 1432 1435 328,baramchal 1448 1450 340,maijgaon 1504 1506 353,sylhet 1555 - 377
720|3|sylhet - 1030 0,maijgaon 1109 1111 24,kulaura 1155 1158 47,shamshernagar 1221 1223 68,bhanugach 1232 1234 75,sreemangal 1257 1302 88,shaistaganj 1354 1357 119,nayapara 1417 1419 137,harashpur 1439 1441 155,akhaura 1520 1525 175,quasba 1541 1543 190,cumilla 1613 1615 222,laksam 1638 1640 245,nangolkot 1655 1657 259,feni 1724 1726 285,chattogram 1855 - 374
721|0|coxs_bazar - 0900 0,chattogram 1210 1230 127,feni 1357 1359 216,nangolkot 1424 1426 243,laksam 1442 1444 256,cumilla 1506 1508 280,quasba 1538 1540 311,akhaura 1605 1608 327,brahmanbaria 1626 1630 343,ashuganj 1645 1647 356,bhairab_bazar 1655 1657 359,narsingdi 1727 1729 390,dhaka 1830 - 446
722|0|dhaka - 2030 0,biman_bandar 2053 2058 17,narsingdi 2135 2138 56,bhairab_bazar 2208 2211 86,ashuganj 2219 2221 89,brahmanbaria 2236 2239 103,akhaura 2305 2308 119,quasba 2324 2326 134,cumilla 2356 2358 166,laksam 0021 0023 190,nangolkot 0037 0039 203,feni 0104 0106 230,chattogram 0240 0300 319,coxs_bazar 0600 - 446
723|3|chattogram - 2145 0,feni 2304 2307 89,laksam 2345 2347 129,cumilla 0009 0012 153,akhaura 0105 0110 200,shaistaganj 0229 0232 256,sreemangal 0310 0313 287,shamshernagar 0338 0340 306,kulaura 0404 0407 327,maijgaon 0435 0437 351,sylhet 0545 - 374
724|0|sylhet - 2200 0,maijgaon 2239 2241 24,baramchal 2258 2300 38,kulaura 2313 2316 49,shamshernagar 2340 2342 71,sreemangal 0008 0013 90,shaistaganj 0050 0053 121,akhaura 0215 0220 177,cumilla 0303 0305 224,laksam 0327 0329 248,feni 0407 0409 288,chattogram 0535 - 377
725|2|khulna - 2145 0,daulatpur 2157 2159 7,noapara 2222 2225 29,jashore 2253 2257 56,mubarakganj 2324 2326 85,kotchandpur 2338 2340 97,darshana_halt 0005 0007 123,chuadanga 0021 0024 137,alamdanga 0040 0042 153,poradaha 0058 0100 168,kushtia_court 0112 0115 180,kumarkhali 0137 0139 193,pangsha 0200 0202 213,rajbari 0235 0245 238,faridpur 0312 0315 270,bhanga 0345 0347 300,dhaka 0510 - 382
726|3|dhaka - 0800 0,bhanga 0907 0909 82,faridpur 0939 0942 113,rajbari 1015 1025 145,pangsha 1058 1100 169,kumarkhali 1120 1122 189,kushtia_court 1139 1141 203,poradaha 1152 1154 214,alamdanga 1209 1211 230,chuadanga 1227 1230 245,darshana_halt 1250 1253 260,kotchandpur 1316 1318 286,mubarakganj 1330 1333 297,jashore 1404 1408 327,noapara 1441 1444 353,daulatpur 1508 1510 375,khulna 1540 - 382
727|4|khulna - 0715 0,noapara 0748 0751 29,jashore 0819 0823 55,mubarakganj 0850 0852 85,kotchandpur 0903 0905 96,darshana_halt 0941 0944 122,chuadanga 1003 1006 137,alamdanga 1021 1023 152,poradaha 1039 1042 168,bheramara 1059 1102 187,paksey 1114 1116 195,ishwardi 1125 1140 203,natore 1213 1216 237,ahsanganj 1257 1300 259,santahar 1325 1330 281,akkelpur 1350 1352 298,joypurhat 1405 1408 313,birampur 1436 1438 346,fulbari 1449 1451 357,parbatipur 1510 1520 375,saidpur 1537 1542 390,nilphamari 1605 1608 409,domar 1624 1627 426,chilahati 1700 - 441
728|4|chilahati - 0830 0,domar 0848 0851 16,nilphamari 0907 0910 32,saidpur 0930 0935 51,parbatipur 0955 1015 66,fulbari 1036 1039 84,birampur 1050 1053 96,joypurhat 1122 1125 128,akkelpur 1139 1141 143,santahar 1200 1205 161,ahsanganj 1228 1231 182,natore 1255 1300 204,ishwardi 1340 1400 239,paksey 1410 1412 246,bheramara 1424 1427 255,poradaha 1444 1447 274,alamdanga 1502 1504 289,chuadanga 1520 1523 305,darshana_halt 1545 1548 319,kotchandpur 1614 1616 345,mubarakganj 1628 1630 357,jashore 1658 1708 386,noapara 1736 1739 413,khulna 1825 - 441
729|-|chattogram - 1715 0,kumira 1740 1742 22,feni 1840 1843 89,hasanpur 1905 1907 111,nangolkot 1915 1917 116,laksam 1935 1955 129,chitoshi_road 2010 2012 140,meher 2021 2023 149,hajiganj 2037 2039 160,modhu_road 2052 2054 169,chandpur_court 2108 2108 180,chandpur 2125 - 181
730|-|chandpur - 0500 0,chandpur_court 0505 0507 1,modhu_road 0522 0524 12,hajiganj 0535 0537 21,meher 0550 0552 32,chitoshi_road 0604 0606 40,laksam 0620 0640 52,nangolkot 0654 0656 65,hasanpur 0703 0705 70,feni 0727 0730 92,kumira 0830 0832 158,chattogram 0900 - 181
731|0|rajshahi - 1500 0,abdulpur 1540 1600 41,natore 1617 1620 58,madhnagar 1633 1635 72,ahsanganj 1644 1646 81,santahar 1720 1730 102,akkelpur 1750 1752 120,joypurhat 1807 1810 135,panchbibi 1828 1830 145,birampur 1850 1853 168,fulbari 1904 1907 179,parbatipur 1925 1945 197,saidpur 2011 2014 212,nilphamari 2033 2036 231,domar 2058 2101 247,chilahati 2130 - 263
732|0|chilahati - 0500 0,domar 0518 0521 16,nilphamari 0536 0539 32,saidpur 0604 0608 51,parbatipur 0625 0645 66,fulbari 0703 0706 84,birampur 0717 0720 96,hili 0733 0733 109,panchbibi 0745 0747 119,joypurhat 0758 0801 129,akkelpur 0815 0817 143,santahar 0840 0845 161,ahsanganj 0907 0910 182,madhnagar 0919 0921 191,natore 0932 0935 205,abdulpur 0955 1015 222,rajshahi 1110 - 263
733|3|rajshahi - 0620 0,abdulpur 0700 0720 41,natore 0747 0751 58,madhnagar 0805 0807 72,ahsanganj 0816 0819 81,santahar 0845 0850 102,akkelpur 0910 0912 120,jamalganj 0920 0922 127,joypurhat 0930 0933 135,panchbibi 0944 0946 145,hili 0956 0958 155,birampur 1010 1013 168,fulbari 1031 1034 179,parbatipur 1110 1130 197,saidpur 1147 1152 212,nilphamari 1211 1214 231,domar 1230 1233 248,chilahati 1300 - 264
734|3|chilahati - 1500 0,domar 1521 1524 16,nilphamari 1541 1544 32,saidpur 1615 1619 51,parbatipur 1635 1655 66,fulbari 1713 1716 84,birampur 1727 1730 96,panchbibi 1759 1801 119,joypurhat 1812 1815 129,jamalganj 1823 1825 136,akkelpur 1833 1835 143,santahar 1855 1900 161,ahsanganj 1922 1924 183,madhnagar 1933 1935 191,natore 1950 1953 205,abdulpur 2010 2030 222,rajshahi 2130 - 264
735|-|dhaka - 1130 0,biman_bandar 1153 1158 17,gafargaon 1345 1347 84,mymensingh 1435 1438 121,narundi 1516 1518 156,jamalpur_town 1538 1542 175,kendua_bazar 1600 1602 183,sarishabari 1633 1635 197,tarakandi 1700 - 205
736|-|tarakandi - 1730 0,sarishabari 1745 1747 8,kendua_bazar 1817 1819 22,jamalpur_town 1838 1841 30,narundi 1903 1905 49,mymensingh 1945 1948 84,gafargaon 2034 2037 121,biman_bandar 2222 2222 188,dhaka 2255 - 205
737|3|dhaka - 0715 0,biman_bandar 0738 0743 17,narsingdi 0822 0824 56,methikanda 0838 0840 73,bhairab_bazar 0853 0913 86,kuliarchar 0932 0934 101,bajitpur 0942 0944 106,sararchar 0952 0954 109,manikkhali 1010 1012 119,gachihata 1022 1024 125,kishoreganj 1110 - 135
738|-|kishoreganj - 0630 0,gachihata 0645 0647 10,manikkhali 0657 0659 16,sararchar 0715 0717 26,bajitpur 0725 0727 29,kuliarchar 0735 0737 34,bhairab_bazar 0800 0820 49,methikanda 0838 0840 62,narsingdi 0902 0904 79,biman_bandar 0953 0953 118,dhaka 1035 - 135
739|3|dhaka - 2200 0,biman_bandar 2223 2228 17,narsingdi 2309 2311 56,bhairab_bazar 2340 2343 86,shaistaganj 0122 0125 175,sreemangal 0209 0211 206,bhanugach 0230 0232 218,shamshernagar 0241 0243 225,kulaura 0308 0311 247,baramchal 0325 0327 259,maijgaon 0343 0345 272,sylhet 0500 - 296
740|1|sylhet - 2330 0,maijgaon 0009 0011 24,baramchal 0028 0030 38,kulaura 0043 0046 49,shamshernagar 0109 0111 71,bhanugach 0120 0122 78,sreemangal 0141 0144 90,shaistaganj 0230 0233 122,bhairab_bazar 0403 0406 210,narsingdi 0434 0436 240,biman_bandar 0512 0512 279,dhaka 0540 - 296
741|-|chattogram - 2330 0,feni 0050 0052 89,laksam 0130 0132 129,cumilla 0155 0157 153,akhaura 0247 0250 200,brahmanbaria 0307 0310 216,bhairab_bazar 0330 0333 232,dhaka 0510 - 319
742|-|dhaka - 2315 0,biman_bandar 2338 2343 17,bhairab_bazar 0049 0052 86,brahmanbaria 0112 0116 103,akhaura 0147 0150 119,cumilla 0233 0235 166,laksam 0258 0300 190,feni 0340 0342 230,chattogram 0515 - 319
743|-|dhaka - 1815 0,biman_bandar 1838 1843 17,joydebpur 1914 1918 33,sreepur 1944 1946 56,gafargaon 2035 2037 84,mymensingh 2123 2128 122,piyarpur 2158 2200 148,nandina 2222 2224 166,jamalpur_town 2239 2242 176,melandah_bazar 2258 2300 188,islampur_bazar 2316 2318 201,dewanganj_bazar 2350 - 210
744|-|dewanganj_bazar - 0640 0,islampur_bazar 0654 0659 9,melandah_bazar 0715 0720 22,jamalpur_town 0736 0741 35,nandina 0754 0756 45,piyarpur 0816 0818 62,mymensingh 0850 0855 88,gafargaon 0945 0947 126,sreepur 1035 1037 154,biman_bandar 1140 1140 194,dhaka 1215 - 210
745|-|dhaka - 1645 0,biman_bandar 1708 1713 17,joydebpur 1738 1741 33,sreepur 1817 1817 56,kaoraid 1856 1856 68,gafargaon 1922 1925 85,mymensingh 2032 2037 123,bidyaganj 2113 2115 140,piyarpur 2128 2130 150,narundi 2141 2143 158,jamalpur_town 2205 2209 177,sarishabari 2258 2301 198,tarakandi 2330 - 207
746|-|tarakandi - 0200 0,sarishabari 0215 0218 8,jamalpur_town 0306 0311 30,narundi 0333 0335 49,piyarpur 0346 0348 57,bidyaganj 0401 0403 67,mymensingh 0425 0430 84,gafargaon 0516 0518 122,kaoraid 0542 0542 138,sreepur 0615 0615 151,joydebpur 0655 0657 174,biman_bandar 0723 0723 190,dhaka 0800 - 207
747|1|khulna - 2115 0,daulatpur 2127 2129 7,noapara 2152 2155 29,jashore 2223 2227 56,mubarakganj 2254 2256 85,kotchandpur 2308 2310 97,darshana_halt 2335 2338 123,chuadanga 2357 0000 137,alamdanga 0016 0018 153,poradaha 0034 0037 168,bheramara 0054 0057 187,ishwardi 0120 0130 203,natore 0207 0210 237,santahar 0305 0310 280,akkelpur 0330 0332 298,joypurhat 0346 0349 313,birampur 0417 0419 346,fulbari 0430 0432 357,parbatipur 0450 0500 375,saidpur 0517 0522 390,nilphamari 0541 0545 409,domar 0601 0623 426,chilahati 0645 - 441
748|1|chilahati - 1830 0,domar 1848 1851 16,nilphamari 1907 1910 32,saidpur 1929 1934 51,parbatipur 1950 2010 66,fulbari 2028 2031 84,birampur 2042 2045 96,joypurhat 2114 2117 128,akkelpur 2131 2133 143,santahar 2155 2200 161,natore 2240 2243 204,ishwardi 2320 2340 238,bheramara 0000 0003 254,poradaha 0021 0024 273,alamdanga 0040 0042 289,chuadanga 0100 0103 304,darshana_halt 0124 0126 319,kotchandpur 0150 0152 345,mubarakganj 0204 0206 356,jashore 0241 0245 386,noapara 0313 0316 412,daulatpur 0341 0343 434,khulna 0410 - 441
749|-|dhaka - 1845 0,biman_bandar 1908 1913 17,narsingdi 1953 1955 56,methikanda 2012 2014 73,bhairab_bazar 2030 2050 86,kuliarchar 2109 2111 101,bajitpur 2120 2122 106,sararchar 2130 2132 109,manikkhali 2148 2150 119,gachihata 2200 2202 125,kishoreganj 2240 - 135
750|3|kishoreganj - 1250 0,gachihata 1306 1308 10,manikkhali 1331 1333 16,sararchar 1352 1354 26,bajitpur 1403 1405 29,kuliarchar 1413 1415 34,bhairab_bazar 1440 1500 49,methikanda 1513 1515 62,narsingdi 1529 1531 79,biman_bandar 1612 1612 118,dhaka 1645 - 135
751|5|dhaka - 2145 0,biman_bandar 2208 2213 17,joydebpur 2236 2238 33,tangail 2332 2334 96,ibrahimabad 2354 2356 117,sh_m_mansur_ali 0012 0014 131,ullapara 0031 0033 149,boral_bridge 0053 0055 171,azim_nagar 0157 0159 212,natore 0236 0245 236,santahar 0335 0340 279,bogura 0420 0423 319,sonatola 0453 0455 347,bonarpara 0511 0514 362,gaibandha 0537 0540 382,bamondanga 0609 0611 406,pirgacha 0629 0631 421,kaunia 0648 0651 434,teesta_junction 0658 0700 438,lalmonirhat 0720 - 450
752|5|lalmonirhat - 0950 0,teesta_junction 1006 1008 12,kaunia 1015 1018 16,pirgacha 1034 1036 29,bamondanga 1052 1055 44,gaibandha 1124 1127 68,bonarpara 1149 1152 88,sonatola 1209 1211 103,bogura 1241 1244 131,santahar 1330 1335 171,natore 1418 1421 214,azim_nagar 1448 1450 238,boral_bridge 1537 1539 279,ullapara 1559 1603 301,sh_m_mansur_ali 1622 1625 319,ibrahimabad 1643 1650 333,tangail 1710 1718 354,joydebpur 1836 1840 417,dhaka 1945 - 450
753|0|dhaka - 1430 0,biman_bandar 1453 1458 17,joydebpur 1521 1524 33,mirzapur 1557 1559 70,tangail 1626 1628 96,ibrahimabad 1648 1650 117,sh_m_mansur_ali 1706 1709 131,jamtail 1717 1719 137,ullapara 1731 1734 149,boral_bridge 1806 1809 171,chatmohar 1823 1828 185,ishwardi_bypass 1848 1851 207,abdulpur 1906 1909 220,rajshahi 2020 - 262
754|0|rajshahi - 0740 0,abdulpur 0820 0822 41,ishwardi_bypass 0837 0839 55,chatmohar 0858 0901 76,boral_bridge 0914 0917 91,ullapara 0936 0939 112,jamtail 0951 0953 125,sh_m_mansur_ali 1001 1004 131,ibrahimabad 1020 1022 145,tangail 1042 1044 166,mirzapur 1108 1110 192,joydebpur 1205 1208 229,dhaka 1310 - 262
755|6|dhaka - 1500 0,sreenagar 1533 1533 36,mawa 1536 1538 40,padma 1551 1553 55,shibchar 1603 1605 66,bhanga 1628 1630 82,pukuria 1645 1645 88,talma 1646 1646 98,faridpur 1703 1706 113,amirabad 1718 1718 124,pachuria 1735 1735 137,rajbari 1745 1800 145,kalukhali 1823 1825 162,pangsha 1835 1837 169,khoksha 1851 1853 182,kumarkhali 1903 1905 189,kushtia_court 1922 1925 203,poradaha 1945 2010 214,mirpur 2020 2022 223,bheramara 2032 2035 233,paksey 2047 2049 241,ishwardi 2105 2125 249,rajshahi 2230 - 308
756|6|rajshahi - 0640 0,ishwardi 0740 0800 59,paksey 0810 0812 67,bheramara 0824 0827 75,mirpur 0837 0839 85,poradaha 0850 0910 94,kushtia_court 0922 0925 106,kumarkhali 0942 0944 119,khoksha 1001 1003 127,pangsha 1018 1020 139,kalukhali 1029 1031 146,rajbari 1050 1105 164,pachuria 1114 1114 171,amirabad 1132 1132 184,faridpur 1147 1149 196,talma 1205 1205 211,pukuria 1210 1210 221,bhanga 1224 1226 226,shibchar 1247 1249 243,padma 1259 1301 253,mawa 1314 1316 268,sreenagar 1318 1318 272,dhaka 1400 - 308
757|-|dhaka - 2045 0,biman_bandar 2108 2113 17,joydebpur 2136 2138 33,tangail 2232 2234 96,ibrahimabad 2254 2256 117,jamtail 2317 2319 137,chatmohar 2356 2358 183,natore 0049 0052 235,ahsanganj 0113 0116 257,santahar 0155 0200 278,akkelpur 0220 0222 296,joypurhat 0237 0239 311,panchbibi 0250 0252 321,birampur 0312 0314 344,fulbari 0325 0327 355,parbatipur 0350 0410 373,chirirbandar 0425 0427 387,dinajpur 0445 0450 402,setabganj 0520 0522 432,pirganj 0536 0539 444,thakurgaon_road 0602 0605 466,ruhia 0622 0638 481,kismat 0647 0649 488,panchagarh 0710 - 503
758|-|panchagarh - 0720 0,kismat 0736 0738 15,ruhia 0746 0748 22,thakurgaon_road 0802 0805 37,pirganj 0846 0848 59,setabganj 0902 0904 71,dinajpur 0936 0946 101,chirirbandar 1005 1007 116,parbatipur 1025 1045 130,fulbari 1103 1106 148,birampur 1117 1120 159,panchbibi 1140 1142 182,joypurhat 1153 1156 192,akkelpur 1209 1211 207,santahar 1235 1240 224,ahsanganj 1314 1316 246,natore 1338 1341 268,ishwardi_bypass 1426 1428 298,chatmohar 1448 1451 320,jamtail 1528 1530 366,ibrahimabad 1556 1558 386,tangail 1618 1628 407,joydebpur 1748 1753 470,dhaka 1855 - 503
759|2|dhaka - 2245 0,biman_bandar 2308 2313 17,joydebpur 2336 2338 33,tangail 0032 0034 96,ibrahimabad 0054 0056 117,sh_m_mansur_ali 0111 0114 131,ullapara 0130 0133 149,boral_bridge 0151 0153 171,chatmohar 0207 0210 185,ishwardi_bypass 0230 0233 207,abdulpur 0248 0250 220,sardah_road 0316 0318 245,rajshahi 0400 - 262
760|2|rajshahi - 1600 0,sardah_road 1617 1619 16,abdulpur 1645 1647 41,ishwardi_bypass 1701 1703 55,chatmohar 1722 1725 76,boral_bridge 1738 1740 91,ullapara 1759 1802 112,sh_m_mansur_ali 1818 1821 131,ibrahimabad 1838 1840 145,tangail 1900 1902 166,joydebpur 2014 2018 229,dhaka 2115 - 262
761|1|khulna - 1600 0,noapara 1633 1636 29,jashore 1703 1708 55,mubarakganj 1735 1737 85,kotchandpur 1749 1751 96,safdarpur 1800 1802 104,darshana_halt 1821 1824 122,chuadanga 1843 1846 137,alamdanga 1902 1904 152,poradaha 1920 1923 168,mirpur 1933 1935 177,bheramara 1945 1947 187,paksey 1959 2001 195,ishwardi 2010 2030 203,azim_nagar 2043 2045 214,abdulpur 2053 2056 221,rajshahi 2200 - 262
762|1|rajshahi - 0600 0,abdulpur 0640 0642 41,azim_nagar 0651 0653 48,ishwardi 0710 0730 59,paksey 0740 0742 67,bheramara 0754 0757 75,mirpur 0807 0809 85,poradaha 0819 0822 94,alamdanga 0838 0840 110,chuadanga 0856 0859 125,darshana_halt 0920 0923 140,safdarpur 0940 0942 158,kotchandpur 0951 0953 166,mubarakganj 1005 1007 177,jashore 1035 1039 207,noapara 1107 1110 233,khulna 1210 - 262
763|0|khulna - 0900 0,noapara 0933 0936 29,jashore 1004 1008 55,mubarakganj 1049 1051 85,kotchandpur 1102 1104 96,darshana_halt 1128 1131 122,chuadanga 1150 1153 137,alamdanga 1209 1211 152,poradaha 1227 1230 168,mirpur 1240 1242 177,bheramara 1252 1255 187,ishwardi 1315 1325 203,chatmohar 1348 1351 229,boral_bridge 1406 1409 243,ullapara 1427 1430 265,sh_m_mansur_ali 1445 1448 283,ibrahimabad 1529 1532 297,tangail 1552 1554 318,joydebpur 1704 1707 381,biman_bandar 1733 1736 397,dhaka 1805 - 414
764|0|dhaka - 1930 0,biman_bandar 1953 1958 17,joydebpur 2021 2023 33,tangail 2126 2128 96,ibrahimabad 2148 2150 117,sh_m_mansur_ali 2206 2209 131,ullapara 2226 2229 149,boral_bridge 2247 2250 171,chatmohar 2304 2307 185,ishwardi 2345 2355 211,bheramara 0025 0028 227,poradaha 0046 0049 246,alamdanga 0105 0107 262,chuadanga 0124 0127 277,kotchandpur 0216 0218 318,mubarakganj 0230 0232 329,jashore 0307 0312 359,noapara 0340 0343 385,khulna 0440 - 414
765|3|dhaka - 0645 0,biman_bandar 0708 0713 17,joydebpur 0736 0739 33,ibrahimabad 0854 0903 117,muladhuli 1016 1018 195,natore 1057 1100 235,ahsanganj 1120 1122 257,santahar 1155 1205 279,akkelpur 1238 1240 296,joypurhat 1254 1257 311,hili 1314 1316 331,birampur 1325 1328 344,fulbari 1339 1342 355,parbatipur 1400 1410 373,saidpur 1427 1431 388,nilphamari 1450 1455 407,domar 1516 1526 424,chilahati 1600 - 440
766|2|chilahati - 2000 0,domar 2018 2021 16,nilphamari 2037 2040 32,saidpur 2059 2104 51,parbatipur 2120 2140 66,fulbari 2158 2200 84,birampur 2211 2214 96,joypurhat 2243 2246 128,akkelpur 2300 2302 143,santahar 2320 2325 161,ahsanganj 2347 2349 182,natore 0010 0013 204,muladhuli 0112 0114 244,ibrahimabad 0246 0249 323,joydebpur 0411 0415 406,dhaka 0525 - 439
767|-|santahar - 1100 0,talora 1128 1128 20,bogura 1153 1201 40,sonatola 1250 1252 68,mahimaganj 1302 1302 75,bonarpara 1313 1318 83,badiakhali 1328 1330 92,gaibandha 1345 1350 102,bamondanga 1421 1424 127,pirgacha 1442 1445 141,kaunia 1505 1525 155,rangpur 1548 1558 172,badarganj 1626 1629 194,kholahati 1640 1640 202,parbatipur 1655 1720 210,chirirbandar 1740 1743 224,dinajpur 1805 1813 239,setabganj 1848 1850 268,pirganj 1906 1908 281,bhomradah 1918 1920 289,thakurgaon_road 1938 1941 303,ruhia 2000 2002 318,kismat 2012 2012 325,panchagarh 2040 - 340
768|-|panchagarh - 0600 0,kismat 0621 0621 15,ruhia 0633 0635 22,thakurgaon_road 0651 0654 37,bhomradah 0713 0715 51,pirganj 0725 0727 59,setabganj 0743 0746 72,dinajpur 0821 0831 101,chirirbandar 0850 0852 116,parbatipur 0915 0940 130,kholahati 0952 0952 138,badarganj 1005 1008 146,rangpur 1035 1040 168,kaunia 1105 1125 185,pirgacha 1142 1145 199,bamondanga 1204 1207 213,gaibandha 1252 1257 237,badiakhali 1313 1333 248,bonarpara 1343 1348 257,mahimaganj 1357 1357 265,sonatola 1410 1412 272,bogura 1449 1505 300,talora 1543 1543 319,santahar 1615 - 340
769|4|dhaka - 0600 0,biman_bandar 0623 0628 17,joydebpur 0651 0653 33,tangail 0747 0749 96,ibrahimabad 0809 0811 117,sh_m_mansur_ali 0827 0830 131,jamtail 0838 0844 137,ullapara 0856 0859 149,boral_bridge 0928 0931 171,chatmohar 0944 0947 185,ishwardi_bypass 1012 1015 207,abdulpur 1033 1036 220,arani 1047 1049 231,rajshahi 1140 - 262
770|3|rajshahi - 2320 0,arani 2351 2351 31,abdulpur 0005 0007 41,ishwardi_bypass 0022 0025 55,chatmohar 0045 0048 76,boral_bridge 0105 0108 91,sh_m_mansur_ali 0157 0159 131,ibrahimabad 0216 0218 145,joydebpur 0332 0335 229,dhaka 0440 - 262
771|1|dhaka - 0910 0,biman_bandar 0933 0938 17,ibrahimabad 1133 1135 117,chatmohar 1231 1234 181,natore 1343 1346 233,santahar 1445 1450 276,talora 1513 1515 297,bogura 1536 1541 316,sonatola 1611 1613 344,bonarpara 1630 1640 359,gaibandha 1703 1708 379,bamondanga 1737 1740 403,pirgacha 1758 1800 418,kaunia 1816 1836 431,rangpur 1900 - 448
772|0|rangpur - 2000 0,kaunia 2020 2040 17,pirgacha 2056 2058 31,bamondanga 2115 2118 46,gaibandha 2147 2152 70,bonarpara 2215 2225 89,sonatola 2242 2244 104,bogura 2315 2320 133,talora 2340 2342 152,santahar 0010 0015 172,natore 0125 0128 215,ibrahimabad 0334 0336 332,dhaka 0600 - 448
773|5|dhaka - 1455 0,biman_bandar 1517 1522 17,brahmanbaria 1646 1649 103,azampur 1712 1714 122,harashpur 1734 1736 138,shaistaganj 1812 1815 175,sreemangal 1852 1855 206,shamshernagar 1922 1926 225,kulaura 1949 1951 247,maijgaon 2020 2023 270,sylhet 2130 - 293
774|5|sylhet - 0615 0,maijgaon 0655 0657 24,kulaura 0723 0726 47,shamshernagar 0750 0752 68,sreemangal 0817 0820 88,shaistaganj 0857 0857 119,harashpur 0952 0954 155,azampur 1020 1022 172,brahmanbaria 1048 1051 190,bhairab_bazar 1110 1113 207,narsingdi 1143 1145 238,biman_bandar 1224 1224 277,dhaka 1255 - 293
775|6|sirajganj_bazar - 0600 0,sirajganjraipur 0608 0610 1,jamtail 0625 0645 11,sh_m_mansur_ali 0653 0656 18,soydabad 0703 0706 22,ibrahimabad 0718 0720 32,tangail 0740 0748 53,mirzapur 0812 0812 78,hi_tech_city 0831 0833 92,joydebpur 0914 0917 116,biman_bandar 0943 0946 132,dhaka 1015 - 149
776|6|dhaka - 1615 0,biman_bandar 1638 1643 17,joydebpur 1706 1709 33,mirzapur 1742 1742 70,tangail 1811 1813 96,ibrahimabad 1833 1839 117,sh_m_mansur_ali 1855 1857 131,jamtail 1905 1930 137,sirajganjraipur 1943 1945 147,sirajganj_bazar 2010 - 148
777|5|dhaka - 2215 0,biman_bandar 2238 2243 17,joydebpur 2308 2310 33,gafargaon 0027 0029 84,mymensingh 0115 0135 122,gouripur 0200 0205 140,shyamgonj 0218 0221 148,netrokona 0240 0243 164,thakrokona 0257 0257 175,barhatta 0310 0313 182,mohanganj 0410 - 192
778|6|mohanganj - 0800 0,barhatta 0814 0816 10,thakrokona 0826 0826 17,netrokona 0847 0852 28,shyamgonj 0915 0918 44,gouripur 0931 0934 52,mymensingh 1014 1034 70,gafargaon 1119 1122 108,joydebpur 1253 1255 159,biman_bandar 1322 1325 175,dhaka 1355 - 192
779|4|dhalarchar - 0610 0,pabna 0741 0741 53,ishwardi_bypass 0826 0830 81,azim_nagar 0842 0842 88,abdulpur 0925 0925 95,arani 0938 0938 106,sardah_road 0956 0958 120,rajshahi 1025 1035 136,kakonhat 1103 1103 158,lolitnagar 1113 1113 165,amnura_bypass 1124 1124 174,chapainawabganj 1150 - 188
780|3|rajshahi - 1720 0,sardah_road 1737 1739 16,arani 1755 1755 31,abdulpur 1809 1811 41,azim_nagar 1819 1821 48,ishwardi_bypass 1830 1832 56,majhgram 1838 1838 60,dashuria 1852 1852 67,tebunia 1908 1908 77,pabna 1923 1925 86,raghabpur 1935 1935 91,dublia 1949 1949 98,tantibandha 1958 1958 102,sathia_rajapur 2012 2012 110,kashinathpur 2030 2030 121,badherhat 2048 2048 131,dhalarchar 2115 - 138
781|2|dhaka - 1030 0,biman_bandar 1052 1057 17,narsingdi 1136 1139 56,methikanda 1157 1159 73,bhairab_bazar 1215 1235 86,kuliarchar 1254 1256 101,bajitpur 1304 1306 106,sararchar 1314 1316 109,manikkhali 1331 1333 119,gachihata 1340 1342 125,kishoreganj 1410 - 135
782|2|kishoreganj - 1600 0,gachihata 1615 1617 10,manikkhali 1627 1629 16,sararchar 1645 1647 26,bajitpur 1655 1657 29,kuliarchar 1705 1707 34,bhairab_bazar 1728 1748 49,methikanda 1804 1806 62,narsingdi 1827 1830 79,biman_bandar 1920 1920 118,dhaka 2000 - 135
783|2|gobra - 0630 0,borashi 0639 0641 5,gopalganj 0650 0653 11,chandradighalia 0705 0707 20,choto_bahirbag 0718 0720 27,chapta 0732 0734 35,kashiani 0744 0747 42,boalmari_bazar 0809 0811 63,madhukhali 0830 0832 82,baharpur 0855 0857 100,kalukhali 0910 0912 114,pangsha 0921 0923 121,khoksha 0936 0938 133,kumarkhali 0947 0949 141,kushtia_court 1006 1009 154,poradaha 1030 1100 166,bheramara 1117 1120 185,ishwardi 1140 1200 201,rajshahi 1315 - 260
784|1|rajshahi - 1530 0,ishwardi 1630 1640 59,bheramara 1700 1703 75,poradaha 1720 1745 94,kushtia_court 1757 1800 106,kumarkhali 1818 1820 119,khoksha 1830 1832 127,pangsha 1858 1900 139,kalukhali 1910 1912 146,baharpur 1926 1928 160,madhukhali 1951 1954 178,boalmari_bazar 2014 2016 197,kashiani 2040 2043 218,chapta 2052 2054 225,choto_bahirbag 2106 2108 233,chandradighalia 2119 2121 240,gopalganj 2133 2138 249,borashi 2149 2151 255,gobra 2210 - 260
785|2|chattogram - 0915 0,bhatiary 0931 0933 14,feni 1039 1041 90,laksam 1118 1120 130,cumilla 1142 1144 153,akhaura 1235 1240 200,bhairab_bazar 1315 1320 233,sararchar 1352 1354 255,kishoreganj 1428 1433 282,atharabari 1505 1505 307,gouripur 1535 1555 330,mymensingh 1623 1628 348,piyarpur 1706 1708 375,jamalpur_town 1800 - 402
786|2|jamalpur_town - 2000 0,piyarpur 2030 2032 27,mymensingh 2105 2135 54,gouripur 2200 2220 72,atharabari 2247 2247 95,kishoreganj 2321 2326 120,sararchar 2359 0001 147,bhairab_bazar 0030 0035 169,akhaura 0120 0125 202,cumilla 0208 0210 249,laksam 0232 0235 272,feni 0315 0317 312,bhatiary 0425 0427 388,chattogram 0500 - 402
787|3|chattogram - 1700 0,dhaka 2155 - 307
788|4|dhaka - 0700 0,biman_bandar 0722 0727 17,chattogram 1155 - 307
789|3|dhaka - 1315 0,biman_bandar 1337 1342 17,gafargaon 1521 1524 84,mymensingh 1610 1630 121,gouripur 1654 1657 139,shyamgonj 1711 1714 148,netrokona 1733 1736 164,thakrokona 1750 1750 174,barhatta 1801 1804 181,mohanganj 1840 - 192
790|3|mohanganj - 2300 0,barhatta 2316 2319 10,thakrokona 2329 2332 17,netrokona 2350 2353 28,shyamgonj 0015 0018 44,gouripur 0032 0035 52,mymensingh 0110 0130 70,gafargaon 0218 0221 108,dhaka 0455 - 192
791|5|dhaka - 1330 0,biman_bandar 1353 1358 17,rajshahi 1745 1805 258,chapainawabganj 1915 - 305
792|5|chapainawabganj - 0600 0,rajshahi 0650 0700 48,dhaka 1135 - 305
793|-|dhaka - 2330 0,biman_bandar 2353 2358 17,natore 0327 0330 233,santahar 0425 0430 276,joypurhat 0501 0504 309,parbatipur 0605 0625 371,dinajpur 0658 0703 400,pirganj 0805 0808 442,thakurgaon_road 0833 0836 463,panchagarh 0950 - 500
794|-|panchagarh - 1210 0,thakurgaon_road 1250 1255 37,pirganj 1320 1323 59,dinajpur 1412 1420 101,parbatipur 1500 1520 130,joypurhat 1613 1616 192,santahar 1650 1655 224,natore 1736 1739 267,dhaka 2210 - 500
795|3|benapole - 1225 0,jhikargacha 1255 1257 22,jashore 1320 1340 35,mubarakganj 1419 1421 64,kotchandpur 1433 1435 76,darshana_halt 1459 1502 102,chuadanga 1521 1523 116,alamdanga 1539 1541 132,poradaha 1557 1600 147,kushtia_court 1612 1615 159,khoksha 1649 1651 180,kalukhali 1710 1712 200,rajbari 1730 1750 217,faridpur 1822 1825 249,bhanga 1856 1858 279,dhaka 2030 - 362
796|3|dhaka - 2330 0,bhanga 0038 0040 82,faridpur 0111 0114 113,rajbari 0147 0157 145,kalukhali 0215 0217 162,khoksha 0236 0238 182,kushtia_court 0301 0304 203,poradaha 0320 0325 214,alamdanga 0341 0343 230,chuadanga 0401 0404 245,darshana_halt 0425 0428 260,kotchandpur 0452 0454 286,mubarakganj 0508 0510 297,jashore 0540 0600 327,jhikargacha 0619 0621 340,benapole 0700 - 362
797|2|dhaka - 2000 0,biman_bandar 2023 2028 17,natore 0015 0017 233,madhnagar 0031 0033 247,santahar 0105 0110 276,joypurhat 0155 0158 309,parbatipur 0300 0310 371,badarganj 0329 0331 386,rangpur 0358 0403 408,kaunia 0425 0428 426,kurigram 0510 - 449
798|2|kurigram - 0710 0,kaunia 0750 0753 23,rangpur 0813 0823 40,badarganj 0851 0854 62,parbatipur 0925 0945 78,joypurhat 1042 1045 140,santahar 1120 1130 172,madhnagar 1202 1204 202,natore 1219 1222 216,dhaka 1705 - 448
799|0|dhaka - 1000 0,biman_bandar 1022 1027 17,joydebpur 1053 1056 33,gafargaon 1214 1217 84,mymensingh 1305 1310 122,bidyaganj 1332 1334 139,nandina 1408 1412 166,jamalpur_town 1425 1428 176,jaforshahi 1459 1459 191,sarishabari 1521 1524 198,tarakandi 1542 1545 206,jagannathgonj_bazar 1556 1556 221,hemnagar 1616 1616 249,bhuapur 1645 - 260
800|0|bhuapur - 1715 0,hemnagar 1732 1732 11,jagannathgonj_bazar 1751 1751 39,tarakandi 1806 1811 54,sarishabari 1827 1830 62,jaforshahi 1850 1850 69,jamalpur_town 1922 1925 84,nandina 1938 1940 94,bidyaganj 2011 2013 121,mymensingh 2035 2040 138,gafargaon 2137 2139 176,joydebpur 2256 2258 227,dhaka 2355 - 260
801|5|chattogram - 0600 0,kumira 0626 0628 22,feni 0728 0731 89,hasanpur 0752 0754 111,nangolkot 0802 0804 116,laksam 0817 0820 129,cumilla 0841 0844 153,shashidal 0905 0907 173,quasba 0939 0941 184,akhaura 1005 1008 200,brahmanbaria 1026 1029 216,bhairab_bazar 1050 1053 232,methikanda 1108 1110 246,narsingdi 1127 1130 263,biman_bandar 1210 1213 302,dhaka 1240 - 319
802|5|dhaka - 1415 0,biman_bandar 1438 1443 17,narsingdi 1520 1523 56,methikanda 1541 1543 73,bhairab_bazar 1557 1600 86,brahmanbaria 1619 1623 103,akhaura 1642 1645 119,quasba 1701 1703 134,shashidal 1716 1718 146,cumilla 1740 1742 166,laksam 1804 1807 190,nangolkot 1821 1823 203,hasanpur 1830 1832 208,feni 1853 1855 230,kumira 1956 1958 296,chattogram 2030 - 319
803|5|rajshahi - 2100 0,abdulpur 2140 2200 41,natore 2217 2220 58,madhnagar 2246 2248 72,ahsanganj 2257 2259 81,santahar 2321 2325 102,akkelpur 2345 2347 120,joypurhat 0002 0004 135,panchbibi 0015 0017 145,birampur 0037 0040 168,fulbari 0058 0101 179,parbatipur 0130 0150 197,chirirbandar 0205 0207 211,dinajpur 0225 0230 226,setabganj 0301 0303 255,pirganj 0317 0319 268,shibganj 0334 0336 284,thakurgaon_road 0343 0347 290,ruhia 0402 0404 305,kismat 0415 0417 312,panchagarh 0440 - 327
804|6|panchagarh - 0900 0,kismat 0918 0920 15,ruhia 0929 0931 22,thakurgaon_road 0947 0950 37,shibganj 0957 0959 43,pirganj 1015 1017 59,setabganj 1034 1036 72,dinajpur 1107 1115 101,chirirbandar 1134 1136 116,parbatipur 1200 1220 130,fulbari 1238 1241 148,birampur 1252 1255 159,panchbibi 1330 1332 182,joypurhat 1343 1346 192,akkelpur 1412 1414 207,santahar 1440 1445 225,ahsanganj 1507 1509 246,madhnagar 1518 1520 255,natore 1535 1537 269,abdulpur 1555 1615 285,rajshahi 1715 - 327
805|6|dhaka - 1700 0,biman_bandar 1723 1728 17,joydebpur 1751 1754 33,ishwardi_bypass 2050 2052 203,azim_nagar 2101 2103 210,natore 2127 2130 234,santahar 2230 2235 277,akkelpur 2255 2305 295,joypurhat 2319 2322 310,birampur 2351 2353 343,fulbari 0004 0006 354,parbatipur 0040 0100 372,saidpur 0117 0122 387,nilphamari 0141 0144 406,domar 0200 0203 422,chilahati 0245 - 438
806|6|chilahati - 0600 0,domar 0618 0621 16,nilphamari 0637 0640 32,saidpur 0659 0704 51,parbatipur 0720 0730 66,fulbari 0748 0750 84,birampur 0801 0803 96,hili 0814 0816 109,joypurhat 0832 0835 129,akkelpur 0846 0848 143,santahar 0915 0920 161,natore 1001 1004 204,azim_nagar 1028 1030 228,ishwardi_bypass 1039 1041 235,joydebpur 1352 1355 405,dhaka 1455 - 438
807|1|dhaka - 1525 0,biman_bandar 1548 1553 17,joydebpur 1616 1618 33,tangail 1717 1720 96,sh_m_mansur_ali 1755 1758 131,ullapara 1826 1829 149,boral_bridge 1859 1902 171,chatmohar 1916 1920 185,ishwardi 1955 2015 211,pabna 2115 - 239
808|1|pabna - 0800 0,ishwardi 0845 0915 28,chatmohar 0939 0945 54,boral_bridge 1005 1008 69,ullapara 1027 1033 90,sh_m_mansur_ali 1050 1053 108,tangail 1154 1204 144,joydebpur 1304 1306 206,dhaka 1410 - 239
809|3|dhaka - 0830 0,biman_bandar 0853 0858 17,ishwardi_bypass 1230 1232 203,natore 1302 1305 233,santahar 1415 1420 276,bogura 1500 1505 316,sonatola 1535 1537 344,mahimaganj 1546 1546 351,bonarpara 1558 1603 359,gaibandha 1628 1633 379,kaunia 1743 1746 431,lalmonirhat 1810 1900 447,tushbhandar 1945 1947 473,hatibandha 2021 2037 493,barkhata 2048 2051 502,patgram 2123 2128 520,burimari 2145 - 531
810|2|burimari - 1800 0,patgram 1815 1820 11,barkhata 1847 1850 29,hatibandha 1902 1905 38,tushbhandar 1933 1935 58,lalmonirhat 2110 2110 84,kaunia 2133 2136 100,gaibandha 2242 2245 152,bonarpara 2307 2310 172,mahimaganj 2322 2322 180,sonatola 2331 2333 187,bogura 0003 0008 215,santahar 0100 0105 255,natore 0203 0213 298,dhaka 0630 - 531
813|2|coxs_bazar - 1230 0,chattogram 1540 1600 127,dhaka 2100 - 434
814|1|dhaka - 2300 0,biman_bandar 2323 2328 17,chattogram 0340 0420 307,coxs_bazar 0720 - 434
815|3|coxs_bazar - 1945 0,chattogram 2245 2315 127,dhaka 0420 - 434
816|3|dhaka - 0615 0,biman_bandar 0638 0643 17,chattogram 1120 1140 307,coxs_bazar 1440 - 434
821|1|chattogram - 0550 0,sholoshohor 0600 0602 4,janali_hat 0614 0616 11,patiya 0640 0642 28,dohazari 0704 0706 48,satkania 0717 0719 57,harbang 0756 0756 88,chakaria 0810 0812 100,dulahazara 0833 0835 110,ramu 0906 0908 142,coxs_bazar 0925 - 152
822|1|coxs_bazar - 1000 0,ramu 1013 1015 10,islamabad 1032 1034 28,dulahazara 1051 1053 42,chakaria 1115 1117 53,harbang 1130 1132 65,lohagara 1200 1202 82,satkania 1215 1217 95,dohazari 1230 1244 104,patiya 1306 1308 124,gomdandi 1326 1328 137,sholoshohor 1350 1350 147,chattogram 1410 - 152
823|1|chattogram - 1510 0,sholoshohor 1521 1523 4,gomdandi 1540 1542 15,patiya 1600 1602 28,dohazari 1622 1624 47,satkania 1635 1637 56,lohagara 1650 1652 70,harbang 1718 1720 87,chakaria 1732 1734 99,dulahazara 1756 1758 110,islamabad 1815 1817 124,ramu 1834 1836 142,coxs_bazar 1900 - 152
824|1|coxs_bazar - 2000 0,ramu 2015 2017 10,dulahazara 2048 2050 41,chakaria 2112 2114 52,harbang 2126 2126 64,satkania 2205 2207 94,dohazari 2218 2220 103,patiya 2242 2244 123,janali_hat 2310 2312 141,chattogram 2350 - 150
825|1|khulna - 0600 0,noapara 0633 0636 29,singia 0651 0653 40,narail 0713 0716 60,lohagora 0729 0731 75,kashiani 0741 0744 85,bhanga_junction 0813 0816 122,dhaka 0945 - 204
826|1|dhaka - 2000 0,bhanga_junction 2103 2106 82,kashiani 2134 2137 119,lohagora 2148 2150 129,narail 2203 2206 145,singia 2234 2240 164,noapara 2254 2256 176,khulna 2345 - 204
827|1|benapole - 1525 0,jashore 1612 1615 35,narail 1643 1646 57,kashiani 1708 1711 82,muksudpur 1725 1727 98,bhanga_junction 1744 1747 119,dhaka 1900 - 193
828|1|dhaka - 1045 0,bhanga_junction 1147 1150 74,muksudpur 1207 1209 95,kashiani 1219 1222 111,narail 1242 1245 136,jashore 1315 1325 160,benapole 1425 - 195`;
