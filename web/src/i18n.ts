export type Lang = 'bn' | 'en';
/** Picks the text for the current language. */
export type Translate = (bn: string, en: string) => string;
