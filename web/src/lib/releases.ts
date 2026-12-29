/** What changed, newest first. The first entry belongs to the version in package.json. */
export const RELEASES: ReadonlyArray<{ version: string; bn: string[]; en: string[] }> = [
  {
    version: '2.1.1',
    bn: ['বুকিং আজকের তারিখ দিয়ে শুরু হয়, বারের পুরো নাম দেখায়', 'আজ যে ট্রেন ছেড়ে গেছে সেটা চেনা যায় আর বাছা যায় না', 'নিচের bar-এ ভাড়া এখন robot আর button-এর মাঝখানে'],
    en: ['Booking starts on today and shows the full weekday', 'A train that has already left today is marked and cannot be chosen', 'The fare now sits in the middle of the bottom bar'],
  },
  {
    version: '2.1.0',
    bn: [
      'বুকিং form ছোট হয়েছে: উপরে তারিখ, পাশে আগের দিন আর পরের দিন; Class এখন কতজনের পাশে',
      'টিকিট খোলার নিয়ম এখন সেটিংসে, নিজে থেকে Auto থাকে',
      'বুকিং page-এ robot নিচের bar-এ থাকে, কোনো button ঢাকে না',
    ],
    en: [
      'A shorter booking form: the date on top with the day before and after, and Class next to People',
      'The ticket opening rule is now in Settings and stays on Auto',
      'On the booking page the robot sits in the bottom bar and covers no buttons',
    ],
  },
  {
    version: '2.0.0',
    bn: [
      'পুরো app নতুন: এক পথে বুকিং, ট্রেন থেকে Run, Run থেকে টিকিট',
      'এক Run button-এ পরিবারের সব ID একসাথে সিট খোঁজে, কোন ID কী পেল app-এই দেখা যায়',
      'Run সিট ধরলে notification',
      'লাইভ ট্রেন: আসল map-এ সব ট্রেন চলে, পরের স্টেশনের countdown আর 3D',
      'তিনটা রঙ: গোলাপি, আকাশ, স্লেট। সেটিংস থেকে বদলানো যায়',
      'সব feature এক menu-তে, খুঁজেও পাওয়া যায়',
    ],
    en: [
      'The whole app is new: one path from the train to the Run to the tickets',
      'One Run button searches with all family IDs together, and the app shows what each one got',
      'A notification when a Run holds seats',
      'Live trains: every train moves on a real map, with a countdown to the next stop and 3D',
      'Three colour looks in Settings: Rose, Sky and Slate',
      'All features in one menu that can be searched',
    ],
  },
  {
    version: '1.4.0',
    bn: ['নতুন login page: চলন্ত ট্রেনের দৃশ্য, দিনে দিন আর dark theme-এ রাত', 'App খোলার সময় ট্রেনের animated loading screen', 'Password দেখার button'],
    en: ['A new sign-in page with a moving train, by day or, in the dark theme, by night', 'An animated train while the app opens', 'A button to show the password'],
  },
  {
    version: '1.3.0',
    bn: [
      'Railway-র নোটিশ নিজে নিজে আসে',
      'ট্রেনের তালিকা আর সময় প্রতি রাতে official তথ্যের সাথে মেলে',
      'নতুন ট্রেন: রূপসী বাংলা এক্সপ্রেস (827, 828)',
    ],
    en: [
      'Railway notices arrive by themselves',
      'The train list and times are checked against the official data every night',
      'New trains: Ruposhi Bangla Express (827, 828)',
    ],
  },
  {
    version: '1.2.0',
    bn: [
      'Settings page নতুন করে সাজানো: profile ছবি, নাম, text size, শুরুর page আর robot-এর রঙ',
      'Security: password বদল, 2-step verification (2FA) আর auto-lock',
      'Admin: member card, password reset আর activity log',
    ],
    en: [
      'A new Settings page: profile photo, name, text size, start page and robot colour',
      'Security: password change, 2-step verification (2FA) and auto-lock',
      'Admin: member cards, password reset and an activity log',
    ],
  },
  {
    version: '1.1.0',
    bn: ['নতুন version এলে “আপডেট করুন” button', 'Settings-এ App ও data card'],
    en: ['An Update button when a new version arrives', 'App and data card in Settings'],
  },
  {
    version: '1.0.0',
    bn: ['লাইভ ট্রেন, map আর ট্রেনের chat', 'একসাথে 4টি ID দিয়ে গ্রুপ বুকিং'],
    en: ['Live trains, map and train chat', 'Group booking with up to four IDs together'],
  },
];
