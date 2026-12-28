/** Reads the notice pages of railway.gov.bd, a standard Bangladesh government portal. */

export interface ListedNotice {
  id: string;
  title: string;
  path: string;
  publishedMs: number;
  /** About travelling, not a tender, a meeting or a job */
  forPassengers: boolean;
  urgent: boolean;
}

const FOR_PASSENGERS = /টিক[িে]ট|ট্রেন|যাত্রী|সময়সূচ|ভাড়া|চলাচল|স্টেশন|রেল ?সেবা|লাগেজ|\b(train|ticket|passenger|fare|schedule)/i;
const FOR_OFFICES =
  /দরপত্র|দরপ্রস্তাব|টেন্ডার|সভা|নিয়োগ|প্রশিক্ষণ|ট্রেনিং|ভর্তি|বদলি|পদোন্নতি|পরীক্ষা|নিলাম|ইজারা|লীজ|লাইসেন্স|কর্মকর্তা|কর্মচারী|ক্রয়|\b(tender|bid|meeting|training|quotation|auction|procurement|recruitment)/i;
const URGENT = /জরুর|বাতিল|বন্ধ|স্থগিত|পরিবর্তন|বিলম্ব|cancel|suspend|urgent/i;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function toText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, name: string) => {
      if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? all;
      const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim()
    // One way of writing letters such as য়, so they can be compared
    .normalize('NFC');
}

const toDigits = (text: string): string => text.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

export function readNoticeList(html: string): ListedNotice[] {
  return html.split('<tr class="table-tr">').flatMap((row): ListedNotice[] => {
    const title = toText(row.match(/data-column="title">([\s\S]*?)<\/td>/)?.[1] ?? '');
    const path = row.match(/href="(\/pages\/notices\/[^"?#]*?([0-9a-f]{24}))"/);
    const date = toDigits(row.match(/data-column="publish_date">([\s\S]*?)<\/td>/)?.[1] ?? '').match(/(\d{2})-(\d{2})-(\d{4})/);
    if (!title || !path || !date) return [];
    return [
      {
        id: `br-${path[2]}`,
        title: title.slice(0, 200),
        path: path[1],
        publishedMs: Date.parse(`${date[3]}-${date[2]}-${date[1]}T12:00:00+06:00`),
        forPassengers: FOR_PASSENGERS.test(title) && !FOR_OFFICES.test(title),
        urgent: URGENT.test(title),
      },
    ];
  });
}

const MAX_BODY = 900;

/** The text of one notice without its heading. Empty when it is only an attached file. */
export function readNoticeBody(html: string, title: string): string {
  const content = [...html.matchAll(/<rt-renderer\b[^>]*>([\s\S]*?)<\/rt-renderer>/g)].map((m) => m[1]).join(' ');
  const parts = content
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .split(/<\/(?:p|div|li|tr|h\d)>|<br\s*\/?>/i)
    .map(toText)
    .filter((text) => text && text !== title);
  let body = '';
  for (const part of parts) {
    if (body.length + part.length > MAX_BODY) return body ? `${body} …` : `${part.slice(0, MAX_BODY)} …`;
    body += (body ? '\n' : '') + part;
  }
  return body;
}
