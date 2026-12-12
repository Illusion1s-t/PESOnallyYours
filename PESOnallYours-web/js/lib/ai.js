/**
 * Browser-side AI helper — Smart Entry parser + AI Coach.
 * Talks to /api/ai (Vercel). If that is missing, slow, or errors (plain
 * `npx serve`, no API key, offline), the same shared rules in aiShared.js
 * answer instead, so the demo never breaks. Every result carries
 * `source: 'ai' | 'offline'` so the UI can say which one it was.
 */
import { todayString } from './calculations.js';
import {
  MAX_TEXT_LENGTH, parseLocal as parseLocalRules, sanitizeParsed,
  coachLocal, sanitizeCoach, buildCoachSummary,
} from './aiShared.js';

export { buildCoachSummary, coachLocal };

const API_URL = '/api/ai';
const CLIENT_TIMEOUT_MS = 11000; // a little longer than the server's 8s so its answer can arrive

async function post(payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CLIENT_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = res.headers.get('content-type') || '';
    if (!type.includes('application/json')) throw new Error('Not JSON (no /api/ai here)');
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Offline parser using today's local date. */
export function parseLocal(text) {
  const today = todayString();
  return { ...sanitizeParsed(parseLocalRules(text, today), today), source: 'offline' };
}

/**
 * Natural language -> transaction fields.
 * @param {string} text e.g. "paid 350 for tarpaulin for foundation week yesterday"
 * @returns {Promise<{type:'income'|'expense',amount:number,category:string,eventTag:string,notes:string,date:string,source:'ai'|'offline'}>}
 */
export async function parseTransaction(text) {
  const clean = String(text || '').trim().slice(0, MAX_TEXT_LENGTH);
  const today = todayString();
  try {
    const data = await post({ mode: 'parse', text: clean, today });
    if (data.source !== 'ai') console.info('[ai] server used offline parser. Reason:', data.reason || 'unknown');
    return { ...sanitizeParsed(data, today), source: data.source === 'ai' ? 'ai' : 'offline' };
  } catch (e) {
    console.warn('[ai] parseTransaction using local fallback:', e.message);
    return parseLocal(clean);
  }
}

/**
 * Summary numbers -> 2-3 plain-language tips. Send only buildCoachSummary() output.
 * @returns {Promise<{advice:string,warnings:string[],suggestions:string[],source:'ai'|'offline'}>}
 */
export async function getCoachAdvice(summary) {
  try {
    const data = await post({ mode: 'coach', summary });
    if (data.source !== 'ai') console.info('[ai] server used offline coach. Reason:', data.reason || 'unknown');
    const clean = sanitizeCoach(data);
    if (!clean) throw new Error('Bad coach shape');
    return { ...clean, source: data.source === 'ai' ? 'ai' : 'offline' };
  } catch (e) {
    console.warn('[ai] getCoachAdvice using local fallback:', e.message);
    return { ...coachLocal(summary), source: 'offline' };
  }
}
