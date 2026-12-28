/** What changed, newest first. The first entry belongs to the version in package.json. */
export const RELEASES: ReadonlyArray<{ version: string; bn: string[]; en: string[] }> = [
  {
    version: '1.5.0',
    bn: [
      'লাইভ ট্রেন page নতুন: আসল map-এ সব ট্রেন সময়সূচি ধরে চলে',
      'পরের স্টেশনের countdown, আর “ট্রেনের সাথে চলুন”',
      'Slider টেনে বা চালিয়ে দিনের যেকোনো সময়ের ট্রেন দেখা যায়',
      '3D-তে ট্রেন চলে, কেউ location না পাঠালেও',
    ],
    en: [
      'A new Live trains page: every train moves on a real map by the timetable',
      'A countdown to the next stop, and Ride along',
      'Drag or play the slider to see the trains of any time of the day',
      'The 3D train moves, also when nobody shares a location',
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
