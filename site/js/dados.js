/* ============================ decoração ============================ */
const ORNAMENTO = '<svg viewBox="0 0 86 18" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"><path d="M2 9h18M66 9h18"/><path d="M20 9c4-6 9-6 12-2-3 1-5 2-7 2 2 0 4 1 7 2-3 4-8 4-12-2zM66 9c-4-6-9-6-12-2 3 1 5 2 7 2-2 0-4 1-7 2 3 4 8 4 12-2z"/></g><path d="M43 2l6 7-6 7-6-7z" fill="#8e1b17" stroke="currentColor" stroke-width="1"/><circle cx="34.5" cy="9" r="1.4" fill="currentColor"/><circle cx="51.5" cy="9" r="1.4" fill="currentColor"/></svg>';
function decorar(root = document) {
  $$('.panel', root).forEach(p => { if (!p.querySelector(':scope > .corner')) ['tl', 'tr', 'bl', 'br'].forEach(c => { const i = document.createElement('i'); i.className = 'corner ' + c; i.setAttribute('aria-hidden', 'true'); p.prepend(i); }); });
  $$('.divider', root).forEach(d => { if (!d.innerHTML) d.innerHTML = ORNAMENTO; d.setAttribute('aria-hidden', 'true'); });
}

/* ============================ dados (SVG) ============================ */
const DADOS = [4, 6, 8, 10, 12, 20, 100];
const FORMAS = {
  4: { face: 'M50 6 95 88H5z', facet: 'M50 6v56M5 88l45-26 45 26', ty: 66, fs: 24 },
  6: { face: 'M16 12h68a4 4 0 0 1 4 4v68a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z', facet: 'M12 12l10 10h56l10-10M78 22v56l10 10M22 22v56L12 88M22 78h56', ty: 50, fs: 34 },
  8: { face: 'M50 4l44 48-44 44L6 52z', facet: 'M50 4 25 64h50zM25 64l25 32 25-32M6 52l19 12M94 52 75 64', ty: 50, fs: 26 },
  10: { face: 'M50 4l45 40-45 52L5 44z', facet: 'M5 44l23 10 22-12 22 12 23-10M50 4v38M28 54l22 42 22-42', ty: 64, fs: 24 },
  12: { face: 'M50 4l45 33-17 55H22L5 37z', facet: 'M50 22l26 19-10 32H34L24 41zM50 4v18M95 37l-19 4M78 92l-12-19M22 92l12-19M5 37l19 4', ty: 52, fs: 26 },
  20: { face: 'M50 3l43 24v46L50 97 7 73V27z', facet: 'M50 22 80 72H20zM50 3v19M93 27 50 22M7 27l43-5M93 27 80 72M7 27l13 45M93 73l-13-1M7 73l13-1M50 97l30-25M50 97 20 72', ty: 56, fs: 25 },
  100: { face: 'M50 4l27 9 17 23v28L77 87l-27 9-27-9L6 64V36l17-23z', facet: 'M50 20l20 8 9 22-9 22-20 8-20-8-9-22 9-22zM50 4v16M94 36l-15 14M94 64l-15-14M50 96V80M6 36l15 14M6 64l15-14', ty: 50, fs: 22 }
};
function dieSVG(faces, texto) {
  const f = FORMAS[faces] || FORMAS[20];
  const t = String(texto); const fs = t.length >= 3 ? f.fs * 0.72 : f.fs;
  return `<svg class="die-svg" viewBox="0 0 100 100" aria-hidden="true"><path class="face" d="${f.face}"/><path class="facet" d="${f.facet}"/><text x="50" y="${f.ty}" font-size="${fs}">${esc(t)}</text></svg>`;
}

/* ============================ sorte ============================ */
function rnd(n) {
  const a = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n; let x;
  do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim);
  return (x % n) + 1;
}
function parseExpr(s) {
  s = String(s ?? '').replace(/\s+/g, '').toLowerCase();
  if (!s || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(s)) return null;
  const termos = [], re = /([+-]?)(\d*d\d+|\d+)/g; let m;
  while ((m = re.exec(s))) {
    const sinal = m[1] === '-' ? -1 : 1, t = m[2];
    if (t.includes('d')) {
      const [q, fc] = t.split('d'); const qtd = q === '' ? 1 : +q, faces = +fc;
      if (qtd < 1 || qtd > 100 || faces < 2 || faces > 1000) return null;
      termos.push({ tipo: 'd', qtd, faces, sinal });
    } else termos.push({ tipo: 'k', valor: sinal * +t, rot: '' });
  }
  return termos;
}
/* termos: [{tipo:'d',qtd,faces,sinal}|{tipo:'k',valor,rot}] ; adv: 'normal'|'van'|'des' */
function executar(termos, adv = 'normal', rotulo = 'Rolagem') {
  const dTermos = termos.filter(t => t.tipo === 'd');
  const usaAdv = adv !== 'normal' && dTermos.length === 1 && dTermos[0].qtd === 1 && dTermos[0].faces === 20;
  const grupos = [], mods = []; let total = 0, nat = null;
  for (const t of termos) {
    if (t.tipo === 'k') { if (t.valor !== 0 || t.rot) mods.push({ rot: t.rot || '', v: t.valor }); total += t.valor; continue; }
    const rol = [];
    if (usaAdv) {
      const a = rnd(20), b = rnd(20);
      const keepA = adv === 'van' ? a >= b : a <= b;
      rol.push({ v: a, fora: !keepA }, { v: b, fora: keepA });
    } else for (let i = 0; i < t.qtd; i++) rol.push({ v: rnd(t.faces), fora: false });
    const soma = rol.filter(r => !r.fora).reduce((s, r) => s + r.v, 0);
    total += t.sinal * soma;
    grupos.push({ qtd: t.qtd, faces: t.faces, sinal: t.sinal, rol });
  }
  if (dTermos.length === 1 && dTermos[0].qtd === 1 && dTermos[0].faces === 20) {
    const kept = grupos[0].rol.find(r => !r.fora).v;
    if (kept === 20) nat = 'crit'; else if (kept === 1) nat = 'falha';
  }
  const expr = termos.map((t, i) => {
    const s = t.tipo === 'd' ? `${t.qtd}d${t.faces}` : String(Math.abs(t.valor));
    const neg = t.tipo === 'd' ? t.sinal < 0 : t.valor < 0;
    return i === 0 ? (neg ? '-' : '') + s : (neg ? ' - ' : ' + ') + s;
  }).join('');
  return { rotulo, expr, grupos, mods, total, nat, adv: usaAdv ? adv : 'normal', t: Date.now() };
}
function detalheHTML(r) {
  const partes = r.grupos.map((g, i) => {
    const vals = g.rol.map(x => x.fora ? `<s>${x.v}</s>` : `${x.v}`).join(', ');
    const pre = i === 0 ? (g.sinal < 0 ? '− ' : '') : (g.sinal < 0 ? ' − ' : ' + ');
    return `${pre}${g.qtd}d${g.faces} [${vals}]`;
  });
  r.mods.forEach(m => partes.push(` ${m.v < 0 ? '−' : '+'} ${Math.abs(m.v)}${m.rot ? ' (' + esc(m.rot) + ')' : ''}`));
  let s = partes.join('');
  if (r.adv === 'van') s += ' · vantagem'; else if (r.adv === 'des') s += ' · desvantagem';
  return s;
}
