/* ============================ abas ============================ */
function irAba(nome, foco = false) {
  const m = papel === 'mestre';
  if (!$(`#p-${nome}`) || String(nome).startsWith('m-') !== m) nome = m ? 'm-rolagens' : 'status';
  if (!mestreEdita) store.set(K_ABA + (m ? '.m' : ''), nome);
  if (m) { if (nome === 'm-rolagens') atualizarFeed(); else if (nome === 'm-jogadores') carregarJogadores(); }
  if (nome === 'pericias') renderLista('pericias');
  $$('.tab').forEach(t => { const on = t.dataset.tab === nome; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && foco) t.focus(); });
  $$('.tabpanel').forEach(p => { p.hidden = p.id !== `p-${nome}`; });
  const t = $(`.tab[data-tab="${nome}"]`); if (t && t.scrollIntoView && !ehDesktop()) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  requestAnimationFrame(() => $$(`#p-${nome} textarea.inp`).forEach(autoAltura));
}

/* ============================ modal / toast ============================ */
function confirmar(titulo, msg, sim = 'Confirmar') {
  return new Promise(res => {
    const m = $('#modal'), anterior = document.activeElement;
    $('#modalTitulo').textContent = titulo; $('#modalMsg').textContent = msg; $('#modalSim').textContent = sim;
    m.hidden = false; $('#modalNao').focus();
    const fim = v => { m.hidden = true; m.removeEventListener('click', clique); document.removeEventListener('keydown', tecla); if (anterior && anterior.focus) anterior.focus(); res(v); };
    const clique = e => { if (e.target.id === 'modalSim') fim(true); else if (e.target.id === 'modalNao' || e.target === m) fim(false); };
    const tecla = e => { if (e.key === 'Escape') fim(false); };
    m.addEventListener('click', clique); document.addEventListener('keydown', tecla);
  });
}
// pede o nome do jogador e do personagem; resolve com { jogador, nome } ou null se voltar
function pedirAssento(f) {
  return new Promise(res => {
    const m = $('#sentar'), form = $('#sentarForm'), jog = $('#sentarJog'), pers = $('#sentarPers');
    jog.value = (f && f.jogador) || ''; pers.value = (f && f.nome) || '';
    m.hidden = false; jog.focus();
    const fim = v => { m.hidden = true; form.removeEventListener('submit', enviar); m.removeEventListener('click', clique); document.removeEventListener('keydown', tecla); res(v); };
    const enviar = e => { e.preventDefault(); const j = jog.value.trim(); if (!j) { jog.focus(); return; } fim({ jogador: j, nome: pers.value.trim() }); };
    const clique = e => { if (e.target.id === 'sentarNao' || e.target === m) fim(null); };
    const tecla = e => { if (e.key === 'Escape') fim(null); };
    form.addEventListener('submit', enviar); m.addEventListener('click', clique); document.addEventListener('keydown', tecla);
  });
}
/* ============================ imagens ============================ */
// reduz no próprio aparelho: a imagem viaja dentro da ficha, então precisa ser leve
async function reduzirImagem(file, lado) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    if (!im.naturalWidth || !im.naturalHeight) throw new Error('sem-tamanho');
    const k = Math.min(1, lado / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.fillStyle = '#ecdfbf'; g.fillRect(0, 0, c.width, c.height); // PNG transparente ganha fundo de pergaminho
    g.drawImage(im, 0, 0, c.width, c.height);
    const v = imgOk(c.toDataURL('image/jpeg', .8)); if (!v) throw new Error('formato');
    return v;
  } finally { URL.revokeObjectURL(url); }
}
// resolve com a imagem nova, ou undefined se a pessoa desistir
function escolherImagem(lado) {
  return new Promise(res => {
    const inp = $('#fileImg'); inp.value = '';
    inp.oncancel = () => res(undefined);
    inp.onchange = async () => {
      const file = inp.files[0]; if (!file) { res(undefined); return; }
      try { res(await reduzirImagem(file, lado)); }
      catch (e) { console.warn(e); toast('Não consegui abrir essa imagem. Tente um JPG ou PNG.', 'erro'); res(undefined); }
    };
    inp.click();
  });
}
// sem imagem: abre a escolha. Com imagem: mostra grande, com trocar e remover ('' = remover)
function editarImagem(atual, titulo, lado) {
  if (!atual) return escolherImagem(lado);
  return new Promise(res => {
    const m = $('#verImg'), anterior = document.activeElement;
    $('#verImgTitulo').textContent = titulo; $('#verImgFoto').src = atual; $('#verImgFoto').alt = titulo;
    m.hidden = false; $('#verImgFechar').focus();
    const fim = v => { m.hidden = true; m.removeEventListener('click', clique); document.removeEventListener('keydown', tecla); if (anterior && anterior.focus) anterior.focus(); res(v); };
    const clique = e => {
      const id = e.target.id;
      if (id === 'verImgTrocar') fim(escolherImagem(lado)); else if (id === 'verImgRemover') fim(''); else if (id === 'verImgFechar' || e.target === m) fim(undefined);
    };
    const tecla = e => { if (e.key === 'Escape') fim(undefined); };
    m.addEventListener('click', clique); document.addEventListener('keydown', tecla);
  });
}
// desfaz se não couber no armazenamento do aparelho
function guardarImagem(obj, k, v) {
  const antes = obj[k]; obj[k] = v;
  if (papel === 'mestre' ? store.set(K_MESTRE, mestre) : store.set(kFicha(slot), ficha)) return true;
  obj[k] = antes; toast('Sem espaço neste aparelho para mais imagens. Remova alguma antes.', 'erro'); return false;
}
function toast(msg, tipo = '') {
  const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('sai'); setTimeout(() => t.remove(), 320); }, tipo === 'erro' ? 5000 : 3200);
}

/* ============================ busca em textos ============================ */
function dobrar(s) { let o = ''; for (let i = 0; i < s.length; i++) { const ch = s[i]; const b = ch.normalize('NFD')[0].toLowerCase(); o += b.length === 1 ? b : ch; } return o; }
function rolarAte(ta, pos) {
  const cs = getComputedStyle(ta), m = document.createElement('div');
  for (const p of ['width', 'paddingLeft', 'paddingRight', 'paddingTop', 'fontFamily', 'fontSize', 'lineHeight', 'letterSpacing', 'borderLeftWidth', 'borderRightWidth', 'boxSizing']) m.style[p] = cs[p];
  Object.assign(m.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', top: '0', left: '-9999px' });
  m.textContent = ta.value.slice(0, pos); const s = document.createElement('span'); s.textContent = '|'; m.appendChild(s);
  document.body.appendChild(m); const y = s.offsetTop; m.remove();
  ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
  const r = ta.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * 0.5) window.scrollBy({ top: r.top - 140 });
}
function montarBusca(slotEl) {
  const ta = $('#' + slotEl.dataset.busca); if (!ta) return;
  slotEl.innerHTML = `<div class="busca"><svg class="ic" aria-hidden="true" style="color:var(--ink-3)"><use href="#i-search"/></svg><label class="sr" for="b-${ta.id}">Buscar no texto</label><input class="inp" id="b-${ta.id}" type="search" placeholder="Buscar no texto..." autocomplete="off"><span class="busca-n"></span><button class="btn ghost" type="button" data-dir="-1" aria-label="Resultado anterior">‹</button><button class="btn ghost" type="button" data-dir="1" aria-label="Próximo resultado">›</button></div><ul class="busca-res"></ul>`;
  const inp = $('input', slotEl), cnt = $('.busca-n', slotEl), res = $('.busca-res', slotEl);
  let hits = [], atual = -1, qlen = 0;
  function buscar() {
    const q = dobrar(inp.value.trim()); hits = []; atual = -1; qlen = q.length;
    if (q) { const txt = dobrar(ta.value); let i = txt.indexOf(q); while (i >= 0 && hits.length < 500) { hits.push(i); i = txt.indexOf(q, i + q.length); } }
    cnt.textContent = q ? (hits.length ? `${hits.length} achado${hits.length > 1 ? 's' : ''}` : 'nada') : '';
    res.innerHTML = hits.slice(0, 8).map((p, k) => {
      const ini = ta.value.lastIndexOf('\n', p - 1) + 1; let fim = ta.value.indexOf('\n', p); if (fim < 0) fim = ta.value.length;
      const a = Math.max(ini, p - 40), b = Math.min(fim, p + qlen + 60);
      return `<li><button type="button" data-k="${k}">${a > ini ? '…' : ''}${esc(ta.value.slice(a, p))}<mark>${esc(ta.value.slice(p, p + qlen))}</mark>${esc(ta.value.slice(p + qlen, b))}${b < fim ? '…' : ''}</button></li>`;
    }).join('');
  }
  function ir(k) {
    if (!hits.length) return;
    atual = (k + hits.length) % hits.length; const p = hits[atual];
    ta.focus({ preventScroll: true }); ta.setSelectionRange(p, p + qlen); rolarAte(ta, p);
    cnt.textContent = `${atual + 1} de ${hits.length}`;
  }
  let t; inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(buscar, 120); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); buscar(); ir(atual + (e.shiftKey ? -1 : 1)); } });
  slotEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.dir) ir(atual + +b.dataset.dir); else if (b.dataset.k) ir(+b.dataset.k); });
  ta.addEventListener('input', () => { if (inp.value.trim()) { clearTimeout(t); t = setTimeout(buscar, 400); } });
  slotEl.addEventListener('reset-busca', () => { inp.value = ''; buscar(); });
}
