/* ============================ PDF ============================ */
function b64enc(s) { const by = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(bin); }
function b64dec(b) { const bin = atob(b); const by = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); return new TextDecoder().decode(by); }
function latin1(s) {
  s = String(s ?? '').normalize('NFC')
    .replace(/[‘’‚‛′´`]/g, "'")
    .replace(/[“”„‟″«»]/g, '"')
    .replace(/[‐-―−]/g, '-').replace(/…/g, '...').replace(/[•●◦]/g, '*')
    .replace(/[  -   ]/g, ' ').replace(/[​-‍⁠︎️]/g, '')
    .replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (ch === '\n' || (c >= 0x20 && c <= 0x7E) || (c >= 0xA1 && c <= 0xFF && c !== 0xAD)) { out += ch; continue; }
    if (/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Emoji_Component}/u.test(ch) && !/[0-9#*]/.test(ch)) continue;
    const base = ch.normalize('NFD').replace(/\p{M}/gu, '');
    out += base && [...base].every(b => b.codePointAt(0) < 0x100) ? base : '?';
  }
  return out;
}
function slugArquivo(s) {
  return (String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)) || 'personagem';
}
function dataHoje() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

async function gerarPDF(f, jogador) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  const F = { reg: await doc.embedFont(StandardFonts.TimesRoman), bold: await doc.embedFont(StandardFonts.TimesRomanBold), it: await doc.embedFont(StandardFonts.TimesRomanItalic), bi: await doc.embedFont(StandardFonts.TimesRomanBoldItalic) };
  const C = { parch: rgb(0.957, 0.922, 0.835), sombra: rgb(0.55, 0.38, 0.17), ink: rgb(0.16, 0.10, 0.05), ink2: rgb(0.34, 0.24, 0.14), gold: rgb(0.62, 0.47, 0.18), blood: rgb(0.55, 0.11, 0.09), caixa: rgb(0.985, 0.96, 0.9) };
  const W = 595.28, H = 841.89, M = 58, LW = W - 2 * M, BASE = 64;
  const nomePers = latin1(f.nome.trim() || 'Personagem sem nome');
  let page, y; const pags = [];

  const largura = (t, fnt, sz) => fnt.widthOfTextAtSize(t, sz);
  function texto(t, x, yy, fnt, sz, cor = C.ink) { if (t) page.drawText(t, { x, y: yy, size: sz, font: fnt, color: cor }); }
  function centro(t, yy, fnt, sz, cor) { texto(t, (W - largura(t, fnt, sz)) / 2, yy, fnt, sz, cor); }
  function losango(cx, cy, r, cor) { page.drawSvgPath(`M0 ${-r} L${r} 0 L0 ${r} L${-r} 0 Z`, { x: cx, y: cy, color: cor }); }
  function divisor(yy, x0 = M, x1 = W - M) {
    const cx = (x0 + x1) / 2;
    page.drawLine({ start: { x: x0, y: yy }, end: { x: cx - 16, y: yy }, thickness: 0.8, color: C.gold });
    page.drawLine({ start: { x: cx + 16, y: yy }, end: { x: x1, y: yy }, thickness: 0.8, color: C.gold });
    losango(cx, yy, 5, C.blood); losango(cx - 11, yy, 2, C.gold); losango(cx + 11, yy, 2, C.gold);
  }
  function fundo() {
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.parch });
    for (let i = 0; i < 7; i++) { const ins = i * 5; page.drawRectangle({ x: ins, y: ins, width: W - 2 * ins, height: H - 2 * ins, borderColor: C.sombra, borderWidth: 6, borderOpacity: 0.07 }); }
    page.drawRectangle({ x: 24, y: 24, width: W - 48, height: H - 48, borderColor: C.gold, borderWidth: 1.6 });
    page.drawRectangle({ x: 29, y: 29, width: W - 58, height: H - 58, borderColor: C.gold, borderWidth: 0.5 });
    for (const [cx, cy] of [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]]) { losango(cx, cy, 7, C.gold); losango(cx, cy, 3, C.blood); }
  }
  function novaPagina() {
    page = doc.addPage([W, H]); pags.push(page); fundo();
    if (pags.length === 1) return;
    y = H - 50;
    texto(latin1(TITULO_CAMPANHA).toUpperCase(), M, y, F.bold, 8.5, C.gold);
    const t = nomePers; texto(t, W - M - largura(t, F.it, 10), y, F.it, 10, C.ink2);
    y -= 9; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: C.gold });
    y -= 26;
  }
  function garantir(h) { if (y - h < BASE) novaPagina(); }
  function quebrar(t, fnt, sz, maxW) {
    const linhas = [];
    for (const par of latin1(t).split('\n')) {
      if (!par.trim()) { linhas.push(''); continue; }
      let atual = '';
      for (let pal of par.split(/ +/)) {
        if (!pal) continue;
        while (largura(pal, fnt, sz) > maxW) {
          let k = pal.length; while (k > 1 && largura(pal.slice(0, k), fnt, sz) > maxW) k--;
          if (atual) { linhas.push(atual); atual = ''; }
          linhas.push(pal.slice(0, k)); pal = pal.slice(k);
        }
        const tent = atual ? atual + ' ' + pal : pal;
        if (largura(tent, fnt, sz) <= maxW) atual = tent; else { if (atual) linhas.push(atual); atual = pal; }
      }
      linhas.push(atual);
    }
    while (linhas.length && linhas[linhas.length - 1] === '') linhas.pop();
    return linhas;
  }
  function paragrafo(t, x, maxW, fnt, sz, lead, cor) {
    for (const l of quebrar(t, fnt, sz, maxW)) { garantir(lead); y -= lead; texto(l, x, y + 3, fnt, sz, cor); }
  }
  function secao(titulo) {
    garantir(70); y -= 16;
    losango(M + 4, y + 4.5, 4, C.blood);
    texto(latin1(titulo).toUpperCase(), M + 14, y, F.bold, 14, C.blood);
    y -= 8; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: C.gold });
    y -= 6;
  }
  function vazio(msg) { garantir(20); y -= 18; texto(msg, M + 10, y, F.it, 11, C.ink2); y -= 4; }

  // --- capa / cabeçalho
  novaPagina();
  y = H - 64;
  centro(latin1(TITULO_CAMPANHA).toUpperCase(), y, F.bold, 10.5, C.gold);
  y -= 16; divisor(y, M + 120, W - M - 120);
  const nmL = quebrar(nomePers, F.bold, 28, LW);
  for (const l of nmL) { y -= 32; centro(l, y, F.bold, 28, C.ink); }
  const sub = [f.classe, f.raca, `Nível ${f.nivel}`].map(s => latin1(String(s).trim())).filter(Boolean).join('  ·  ');
  y -= 20; centro(sub, y, F.it, 13, C.ink2);
  y -= 16; centro(latin1(`Jogador: ${jogador}`), y, F.reg, 10, C.ink2);
  if (f.foto) try {
    const im = await doc.embedJpg(f.foto), d = im.scaleToFit(170, 170), x = (W - d.width) / 2;
    y -= 14 + d.height;
    page.drawImage(im, { x, y, width: d.width, height: d.height });
    page.drawRectangle({ x, y, width: d.width, height: d.height, borderColor: C.gold, borderWidth: 1.6 });
  } catch (e) { console.warn('foto no PDF:', e); }
  y -= 16; divisor(y);
  y -= 8;

  // --- status
  secao('Status');
  const bArm = bonusArmaduras(f);
  const stats = [['Pontos de Vida', `${f.pv} / ${f.pvMax}`], ['Mana / Energia', `${f.mana} / ${f.manaMax}`], ['Exaustão / Frustração', `${f.san} / ${f.sanMax}`],['Classe de Armadura', bArm ? `${f.ca + bArm}  (base ${f.ca} ${fmtMod(bArm)})` : String(f.ca)],['Deslocamento', f.deslocamento || '-'], ['Classe', f.classe || '-'], ['Raça', f.raca || '-']];
  const colW = LW / 3;
  for (let i = 0; i < stats.length; i += 3) {
    garantir(40); y -= 14;
    stats.slice(i, i + 3).forEach(([k, v], j) => {
      const x = M + j * colW;
      texto(latin1(k).toUpperCase(), x, y, F.bold, 7.5, C.gold);
      const val = quebrar(v, F.reg, 13, colW - 10)[0] || '';
      texto(val, x, y - 16, F.reg, 13, C.ink);
    });
    y -= 26;
  }
  if (f.condicoes.length) {
    garantir(30); y -= 14;
    texto('CONDIÇÕES', M, y, F.bold, 7.5, C.gold);
    y -= 2; paragrafo(f.condicoes.join(', '), M, LW, F.it, 12, 15, C.blood);
    y -= 6;
  }

  // --- atributos
  secao('Atributos');
  if (!f.atributos.length) vazio('Nenhum atributo.');
  const porLinha = 3, gap = 10, bw = (LW - gap * (porLinha - 1)) / porLinha, bh = 46;
  for (let i = 0; i < f.atributos.length; i += porLinha) {
    garantir(bh + 12); y -= bh + 10;
    f.atributos.slice(i, i + porLinha).forEach((a, j) => {
      const x = M + j * (bw + gap);
      page.drawRectangle({ x, y, width: bw, height: bh, color: C.caixa, borderColor: C.gold, borderWidth: 0.8 });
      const nm = quebrar(a.nome || 'Atributo', F.bold, 10, bw - 70)[0] || '';
      texto(nm.toUpperCase(), x + 10, y + bh - 18, F.bold, 10, C.blood);
      texto(a.modManual ? 'modificador manual' : '', x + 10, y + 10, F.it, 8, C.ink2);
      const v = String(a.valor), md = fmtMod(a.mod);
      texto(v, x + bw - 12 - largura(v, F.bold, 22) - 34, y + 15, F.bold, 22, C.ink);
      page.drawCircle({ x: x + bw - 24, y: y + 22, size: 13, color: C.blood });
      texto(md, x + bw - 24 - largura(md, F.bold, 11) / 2, y + 18.5, F.bold, 11, rgb(0.98, 0.92, 0.78));
    });
  }
  y -= 4;

  // --- listas genéricas
  function listar(titulo, linhas, nomeDe, metaDe, descDe, vazioMsg) {
    secao(titulo);
    if (!linhas.length) { vazio(vazioMsg); return; }
    linhas.forEach((r, idx) => {
      const meta = latin1(metaDe(r)); const mw = meta ? largura(meta, F.it, 10.5) : 0;
      const nmLinhas = quebrar(nomeDe(r) || 'Sem nome', F.bold, 12, LW - 16 - (mw ? mw + 14 : 0));
      garantir(22 + nmLinhas.length * 15);
      y -= 18;
      losango(M + 4, y + 4, 2.6, C.gold);
      nmLinhas.forEach((l, k) => { if (k) y -= 15; texto(l, M + 14, y, F.bold, 12, C.ink); });
      if (meta) texto(meta, W - M - mw, y + (nmLinhas.length - 1) * 15, F.it, 10.5, C.ink2);
      const d = descDe(r);
      if (d && d.trim()) { y -= 2; paragrafo(d, M + 14, LW - 14, F.reg, 11, 14.5, C.ink2); }
      if (idx < linhas.length - 1) { y -= 7; page.drawLine({ start: { x: M + 14, y }, end: { x: W - M, y }, thickness: 0.4, color: C.gold, dashArray: [2, 3] }); }
    });
    y -= 4;
  }
  listar('Perícias', f.pericias, r => r.nome, r => `${r.atributo ? r.atributo + ' ' + fmtMod(modAtributo(r.atributo, f)) + '  ·  ' : ''}Bônus ${fmtMod(r.bonus)}  ·  Total ${fmtMod(totalPericia(r, f))}`, r => r.desc, 'Nenhuma perícia.');
  listar('Itens', f.itens, r => r.nome, r => `Qtd. ${r.qtd}`, r => r.desc, 'Nenhum item.');
  listar('Armadura', f.armaduras, r => r.nome, r => [r.slot && `Slot: ${r.slot}`, `CA ${fmtMod(r.ca)}`, r.equipada ? 'equipada' : 'guardada'].filter(Boolean).join('  ·  '), r => r.obs, 'Nenhuma armadura.');
  listar('Magias', f.magias, r => r.nome, r => [r.nivel && `Nível ${r.nivel}`, r.custo && `Custo ${r.custo}`, r.dano && `Dano ${r.dano}${r.tipo ? ' ' + r.tipo.toLowerCase() : ''}`].filter(Boolean).join('  ·  '), r => r.desc, 'Nenhuma magia.');
  listar('Ataques', f.ataques, r => r.nome, r => `Acerto ${fmtMod(r.acerto)}  ·  Dano ${r.dano || '-'}${r.tipo ? ' ' + r.tipo.toLowerCase() : ''}`, r => r.desc, 'Nenhum ataque.');

  for (const [tit, txt] of [['Lore', f.lore], ['Bloco de Notas', f.notas]]) {
    secao(tit);
    if (!txt.trim()) vazio('Em branco.'); else { y -= 4; paragrafo(txt, M, LW, F.reg, 11.5, 15.5, C.ink); }
  }

  // --- rodapés
  pags.forEach((p, i) => {
    page = p;
    const t = `- ${i + 1} de ${pags.length} -`;
    centro(t, 38, F.it, 9, C.ink2);
  });

  const payload = { app: 'rpg-vito', versao: 1, exportadoEm: new Date().toISOString(), jogador, ficha: f };
  doc.setTitle(`Ficha - ${f.nome.trim() || 'Personagem'}`);
  doc.setAuthor(String(jogador));
  doc.setSubject(String(TITULO_CAMPANHA));
  doc.setCreator('Ficha de RPG - ' + TITULO_CAMPANHA);
  doc.setKeywords(['RPGSHEET:' + b64enc(JSON.stringify(payload))]);
  return doc.save();
}
async function exportarPDF() {
  fecharMenu(); if (saveT) salvarAgora();
  if (typeof PDFLib === 'undefined') { toast('A biblioteca de PDF não carregou.', 'erro'); return; }
  try {
    const bytes = await gerarPDF(ficha, nomeJog(slot, ficha));
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `ficha-${slugArquivo(ficha.nome)}-${dataHoje()}.pdf`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast('PDF gerado! Guarde-o bem, ele também serve de backup.', 'ok');
  } catch (err) { console.error(err); toast('Não foi possível gerar o PDF.', 'erro'); }
}
async function lerFichaDoPDF(bytes) {
  const doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
  const kw = doc.getKeywords() || '';
  const i = kw.indexOf('RPGSHEET:'); if (i < 0) throw new Error('sem-dados');
  const b = kw.slice(i + 9).split(/\s/)[0];
  const obj = JSON.parse(b64dec(b));
  if (!obj || typeof obj !== 'object' || !obj.ficha || typeof obj.ficha !== 'object') throw new Error('formato');
  return obj;
}
async function importarPDF(file) {
  if (!file) return;
  let obj;
  try {
    if (file.size > 30 * 1024 * 1024) throw new Error('grande');
    obj = await lerFichaDoPDF(new Uint8Array(await file.arrayBuffer()));
  } catch (err) {
    console.warn(err);
    toast('Arquivo inválido: este PDF não contém uma ficha exportada por este site.', 'erro'); return;
  }
  const nova = normalizar(obj.ficha);
  const ok = await confirmar('Importar ficha', `Substituir a ficha atual de ${nomeJog(slot, ficha)} por "${nova.nome || 'Personagem sem nome'}"? O que está salvo agora será sobrescrito.`, 'Substituir');
  if (!ok) return;
  ficha = nova; salvarAgora(); renderFicha();
  toast('Ficha restaurada com sucesso!', 'ok');
}
