import type { RailAssistantAnswer } from './nl-query';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface RailChatAnswer {
  answer: string;
  /** "ai": written by the model from the app's facts. "rules": the built-in answer, also used offline. */
  source: 'ai' | 'rules';
  /** Why the model was not used. */
  reason?: 'limit' | 'unavailable' | 'unchecked';
  portalUrl?: string;
  smsUri?: string;
  suggestedAction?: RailAssistantAnswer['suggestedAction'];
}

export const MAX_QUESTION_CHARS = 500;
export const MAX_CHAT_MESSAGES = 7;
