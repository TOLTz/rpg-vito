'use strict';
/* ============================ utilidades ============================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const movReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
const dormir = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtMod = n => (n >= 0 ? '+' : '') + n;
const fmtModTxt = n => (n >= 0 ? '+ ' : '− ') + Math.abs(n);
const num = (v, d = 0) => { if (v == null || String(v).trim() === '') return d; const n = Number(String(v ?? '').replace(',', '.').replace(/^\+/, '')); return Number.isFinite(n) ? Math.trunc(n) : d; };
const str = v => (v == null ? '' : String(v));

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const K_SESSAO = 'rpgvito.sessao', K_ABA = 'rpgvito.aba';
const kFicha = s => 'rpgvito.ficha.' + s, kHist = s => 'rpgvito.hist.' + s;
function hashTxt(s) { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.codePointAt(0)) | 0; return (h >>> 0).toString(36); }
