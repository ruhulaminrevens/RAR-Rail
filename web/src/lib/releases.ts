/** What changed, newest first. The first entry belongs to the version in package.json. */
export const RELEASES: ReadonlyArray<{ version: string; bn: string[]; en: string[] }> = [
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
