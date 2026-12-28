/**
 * Search for stations, trains and coaches. The same place can be typed in Bangla, in English, or in one of
 * several English spellings ("Jamtoil", "Jamtail", "জামতৈল"), so each word is also compared by its sound.
 */
export interface Searchable {
  value: string;
  label: string;
  note?: string;
  /** Other names for this option. */
  search?: string;
  /** Related words, such as the stops of a train. They find the option too, but below the real names. */
  also?: string;
}

/** Lower case, one form for Bangla letters that have two encodings, Bangla digits as 0-9, no punctuation. */
export const fold = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/['’.]+/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

const CONSONANTS: Record<string, string> = {
  ক: 'k', খ: 'kh', গ: 'g', ঘ: 'gh', ঙ: 'ng', চ: 'ch', ছ: 'ch', জ: 'j', ঝ: 'j', ঞ: 'n', ট: 't', ঠ: 't', ড: 'd', ঢ: 'd', ণ: 'n',
  ত: 't', থ: 't', দ: 'd', ধ: 'd', ন: 'n', প: 'p', ফ: 'f', ব: 'b', ভ: 'b', ম: 'm', য: 'j', র: 'r', ল: 'l', শ: 's', ষ: 's', স: 's',
  হ: 'h', ৎ: 't', 'ড়': 'r', 'ঢ়': 'r', 'য়': 'y', 'ং': 'ng',
};
const VOWELS: Record<string, string> = {
  অ: 'o', আ: 'a', ই: 'i', ঈ: 'i', উ: 'u', ঊ: 'u', ঋ: 'ri', এ: 'e', ঐ: 'oi', ও: 'o', ঔ: 'ou',
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
};

function latin(word: string): string {
  let out = '';
  const letters = word.match(/[ডঢয]\u09bc|[\s\S]/gu) ?? [];
  letters.forEach((ch, i) => {
    const consonant = CONSONANTS[ch];
    if (consonant === undefined) {
      out += VOWELS[ch] ?? (ch === '্' || ch === 'ঁ' || ch === 'ঃ' ? '' : ch);
      return;
    }
    out += consonant;
    // The unwritten vowel between two consonants
    const next = letters[i + 1];
    if (next && CONSONANTS[next] !== undefined && next !== 'ং') out += 'o';
  });
  return out;
}

/** How a word sounds, roughly: "Jashore", "Jessore" and "যশোর" come out alike or nearly so. */
export function soundOf(word: string): string {
  return latin(word)
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/chh?/g, 'c')
    .replace(/ck/g, 'k')
    .replace(/([kgtdpbjs])h/g, '$1')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 'j')
    .replace(/v/g, 'b')
    .replace(/w/g, 'o')
    .replace(/[ao]+[iy]e?/g, 'e')
    .replace(/y/g, '')
    .replace(/[ao][uo]/g, 'o')
    .replace(/a/g, 'o')
    .replace(/(.)\1+/g, '$1');
}

const bones = (sound: string): string => sound[0] + sound.slice(1).replace(/[aeiou]/g, '');

/** True when `a` becomes the start of `b`, or all of it, with at most `max` letters changed. */
function near(a: string, b: string, max: number): boolean {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    if (Math.min(...next) > max) return false;
    row = next;
  }
  return Math.min(...row.slice(Math.max(0, a.length - max))) <= max;
}

interface Word {
  text: string;
  sound: string;
}

const wordCache = new Map<string, Word[]>();
function wordsOf(text: string): Word[] {
  let words = wordCache.get(text);
  if (!words) {
    words = fold(text)
      .split(' ')
      .filter(Boolean)
      .map((w) => ({ text: w, sound: soundOf(w) }));
    if (wordCache.size > 3000) wordCache.clear();
    wordCache.set(text, words);
  }
  return words;
}

const NO = 99;

/** 0 same word, 1 starts with it, 2 sounds like it, 3 same consonants, 4 a typing slip. */
function rank(typed: Word, words: Word[]): number {
  let best = NO;
  const number = /^\d/.test(typed.text);
  for (const w of words) {
    let r = NO;
    if (w.text === typed.text) r = 0;
    else if (w.text.startsWith(typed.text)) r = 1;
    else if (number || /^\d/.test(w.text)) r = NO;
    else if (typed.sound.length > 1 && w.sound.startsWith(typed.sound)) r = 2;
    else if (typed.text.length >= 4 && bones(typed.sound).length >= 3 && bones(w.sound).startsWith(bones(typed.sound))) r = 3;
    else if (typed.sound.length >= 4 && near(typed.sound, w.sound, typed.sound.length >= 7 ? 2 : 1)) r = 4;
    if (r < best) best = r;
  }
  return best;
}

/** The options that match every typed word, best first. An empty query gives all of them, in their own order. */
export function searchOptions<T extends Searchable>(options: T[], query: string): T[] {
  const typed = wordsOf(query);
  if (typed.length === 0) return options;
  const whole = fold(query);
  // "silk city" also finds Silkcity
  const joined = typed.length > 1 ? wordsOf(whole.replace(/ /g, '')) : [];
  const hits: Array<{ option: T; score: number; guess: boolean }> = [];
  for (const option of options) {
    const names = [...wordsOf(option.label), ...wordsOf(option.search ?? '')];
    const also = wordsOf(option.also ?? '');
    // A typed coach code or train number comes first, so "CHA" gives coach CHA and not a "Chair" coach
    let score = fold(option.value) === whole ? -20 : fold(option.label).startsWith(whole) ? -10 : 0;
    let guess = false;
    for (const word of typed) {
      const name = rank(word, names);
      const other = name > 1 ? rank(word, also) : NO;
      // A related word only counts when it is not a guess
      const r = name > 2 && other <= 2 ? 20 + other : name;
      guess ||= r === 3 || r === 4;
      score += r;
      if (r === NO) break;
    }
    if (score >= NO - 20 && joined.length > 0 && rank(joined[0], names) <= 2) {
      score = 2;
      guess = false;
    }
    if (score < NO - 20) hits.push({ option, score, guess });
  }
  hits.sort((a, b) => a.score - b.score);
  // Guesses are only useful when nothing matches properly
  const sure = hits.filter((h) => !h.guess);
  return (sure.length > 0 ? sure : hits).map((h) => h.option);
}
