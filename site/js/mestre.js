/* ============================ tela do mestre ============================ */
let feedUltimoT = 0, tickMestre = 0;
let mestre = { monstros: [], notas: '' }, timerMestre = null, feedDados = [], feedAssin = '', pjAssin = '';
const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function normMonstro(m) {
  m = m && typeof m === 'object' ? m : {};
  return { nome: str(m.nome), img: imgOk(m.img), ca: num(m.ca, 12), pv: num(m.pv, 10), pvMax: num(m.pvMax, 10), ini: num(m.ini, 0), notas: str(m.notas),
    ataques: (Array.isArray(m.ataques) ? m.ataques : Object.values(m.ataques || {})).filter(Boolean).map(a => ({ nome: str(a.nome), acerto: num(a.acerto, 0), dano: str(a.dano), tipo: str(a.tipo) })) };
}
function normMestre(o) { o = o && typeof o === 'object' ? o : {}; return { monstros: (Array.isArray(o.monstros) ? o.monstros : Object.values(o.monstros || {})).map(normMonstro), notas: str(o.notas) }; }
let saveMT = null;
function salvarMestre() {
  estadoSalvo('salvando'); clearTimeout(saveMT);
  saveMT = setTimeout(salvarMestreAgora, 300);
}
function salvarMestreAgora() {
  clearTimeout(saveMT); saveMT = null;
  if (!store.set(K_MESTRE, mestre)) { estadoSalvo('erro'); return; }
  store.set(K_MESTRE_T, Date.now());
  if (nuvem.ligado()) agendarNuvem(); else estadoSalvo(null);
}
async function enviarMestre() {
  clearTimeout(syncT); syncT = null;
  if (papel !== 'mestre' || !nuvem.ligado()) return;
  try { await nuvem.req('PUT', 'mestre', { dados: mestre, t: store.get(K_MESTRE_T, Date.now()) }, '&print=silent'); estadoSalvo(null); }
  catch (e) { tratarErroNuvem(e); estadoSalvo('local'); }
}
async function puxarMestre() {
  if (!nuvem.ligado()) return;
  try {
    const rem = await nuvem.req('GET', 'mestre');
    if (papel !== 'mestre') return;
    const tl = store.get(K_MESTRE_T, 0);
    if (rem && rem.dados && (rem.t || 0) > tl) { mestre = normMestre(rem.dados); store.set(K_MESTRE, mestre); store.set(K_MESTRE_T, rem.t); renderMestre(); }
    else if ((tl && (!rem || (rem.t || 0) < tl)) || (!rem && store.get(K_MESTRE, null))) enviarMestre();
  } catch (e) { tratarErroNuvem(e); }
}
function entrarMestre() {
  fecharEdicao();
  papel = 'mestre'; slot = null; salvarSessao();
  document.body.classList.add('mestre');
  mestre = normMestre(store.get(K_MESTRE, null));
  ficha = fichaVazia();
  hist = (store.get(kHist('mestre'), []) || []).map(normRolagem).slice(0, 30);
  $('#gate').hidden = true; $('#slots').hidden = true; $('#app').hidden = false;
  $('#hdrNome').textContent = 'Mestre'; $('#hdrJog').textContent = 'Tela do mestre';
  $('#feedAviso').hidden = $('#pjAviso').hidden = nuvem.ativo();
  $('#feedFiltro').innerHTML = '<option value="">Todos os jogadores</option>' + JOGADORES.map((n, i) => `<option value="${i}">${esc(n)}</option>`).join('') + '<option value="-1">Mestre</option>';
  feedAssin = pjAssin = ''; fichasNuvem = null; feedUltimoT = 0; feedDados = [];
  renderMestre(); renderHist(); montarSelectAttr(); estadoSalvo(null); atualizarIndicadorNuvem();
  $('#stage').innerHTML = '<div class="stage-idle">Os dados aguardam o seu destino...</div>'; $('#stage').classList.remove('crit', 'falha');
  irAba(store.get(K_ABA + '.m', 'm-rolagens'));
  clearInterval(timerMestre);
  timerMestre = setInterval(() => { if (document.hidden || papel !== 'mestre') return; const a = abaAtual(); if (a === 'm-rolagens') atualizarFeed(); else if (a === 'm-jogadores' && ++tickMestre % 3 === 0) carregarJogadores(); }, 4000);
  puxarMestre();
  window.scrollTo(0, 0);
}
function renderMestre() {
  $('#fMNotas').value = mestre.notas;
  renderMonstros();
  $$('.busca-slot').forEach(b => b.dispatchEvent(new Event('reset-busca')));
}
function feedLocal() {
  const out = [];
  JOGADORES.forEach((_, i) => { const n = nomeJog(i, store.get(kFicha(i), null)); (store.get(kHist(i), []) || []).forEach(r => out.push({ ...normRolagem(r), slot: i, jogador: n })); });
  (store.get(kHist('mestre'), []) || []).forEach(r => out.push({ ...normRolagem(r), slot: -1, jogador: 'Mestre' }));
  return out;
}
async function atualizarFeed() {
  let lista;
  if (nuvem.ligado()) {
    try {
      const q = feedUltimoT ? `&orderBy=%22t%22&startAt=${feedUltimoT}` : '&orderBy=%22t%22&limitToLast=150';
      const d = await nuvem.req('GET', 'rolagens', undefined, q);
      const novos = Object.entries(d || {}).map(([id, r]) => ({ ...normRolagem(r), id }));
      const mapa = new Map((feedUltimoT ? feedDados.filter(r => r.id) : []).map(r => [r.id, r]));
      novos.forEach(r => mapa.set(r.id, r));
      lista = [...mapa.values()].sort((a, b) => b.t - a.t).slice(0, 300);
      if (lista.length) feedUltimoT = Math.max(feedUltimoT, lista[0].t);
    }
    catch (e) { tratarErroNuvem(e); lista = feedLocal(); }
  } else lista = feedLocal();
  lista.sort((a, b) => b.t - a.t); feedDados = lista; renderFeed();
}
function renderFeed(forcar) {
  const f = $('#feedFiltro').value;
  const l = feedDados.filter(r => f === '' || String(r.slot) === f).slice(0, 150);
  const assin = f + '|' + l.length + '|' + (l[0] ? l[0].t + l[0].rotulo : '');
  if (!forcar && assin === feedAssin) return; feedAssin = assin;
  $('#feed').innerHTML = l.map(r => `<li class="${r.nat || ''}"><div class="h-rot"><span class="h-who">${esc(r.jogador || '?')}${r.personagem ? ' · ' + esc(r.personagem) : ''}</span>${esc(r.rotulo)}<time>${hora(r.t)}</time></div><div class="h-det">${detalheHTML(r)}</div><div class="h-tot">${r.total}</div></li>`).join('');
  $('#feedVazio').hidden = l.length > 0;
}
// depois da primeira carga, confere só a data de cada ficha e baixa as que mudaram (as fotos pesam)
let fichasNuvem = null;
async function baixarFichas() {
  const ler = v => ({ f: normalizar(v.ficha), t: num(v.t, 0) });
  if (!fichasNuvem) {
    const d = await nuvem.req('GET', 'fichas'), todas = {};
    for (const [k, v] of Object.entries(d || {})) if (v && v.ficha) todas[k] = ler(v);
    fichasNuvem = todas; return;
  }
  const cache = fichasNuvem;
  await Promise.all(JOGADORES.map(async (_, i) => {
    const t = await nuvem.req('GET', `fichas/${i}/t`);
    if (t == null || (cache[i] && cache[i].t === num(t, 0))) return;
    const v = await nuvem.req('GET', `fichas/${i}`); if (v && v.ficha) cache[i] = ler(v);
  }));
}
async function carregarJogadores() {
  const fichas = {};
  if (nuvem.ligado()) {
    try { await baixarFichas(); } catch (e) { tratarErroNuvem(e); }
    Object.assign(fichas, fichasNuvem);
  }
  JOGADORES.forEach((_, i) => { if (!fichas[i]) { const l = store.get(kFicha(i), null); if (l) fichas[i] = { f: normalizar(l), t: store.get(kFichaT(i), 0) }; } });
  renderJogadores(fichas);
}
function renderJogadores(fichas) {
  const assin = JSON.stringify(fichas); if (assin === pjAssin) return; pjAssin = assin;
  const abertos = new Set($$('#pjGrid details[open]').map(d => d.dataset.slot));
  const barra = (a, m, cls) => `<span class="minibar ${cls}"><i style="width:${m > 0 ? Math.max(0, Math.min(100, a / m * 100)) : 0}%"></i></span>`;
  $('#pjGrid').innerHTML = JOGADORES.map((jog, i) => {
    const reg = fichas[i];
    if (!reg) return `<article class="pj"><h3>Assento livre</h3><p class="sub">${esc(jog)}</p></article>`;
    const f = reg.f, b = bonusArmaduras(f); jog = nomeJog(i, f);
    const lista = (arr, fn) => arr.length ? arr.map(fn).join(' · ') : '<i>nenhum</i>';
    return `<article class="pj">
      <div class="pj-top">${f.foto ? `<img class="pj-foto" src="${esc(f.foto)}" alt="Foto de ${esc(f.nome || 'personagem')}">` : ''}<div><h3>${esc(f.nome || 'Sem nome')}</h3>
      <p class="sub" style="margin:0">${esc(jog)} · ${esc([f.classe, f.raca].filter(Boolean).join(' ') || 'sem classe')} · Nv ${f.nivel}</p></div></div>
      <div class="mini"><span class="lbl">PV</span>${barra(f.pv, f.pvMax, 'pv')}<b>${f.pv}/${f.pvMax}</b></div>
      <div class="mini"><span class="lbl">Mana</span>${barra(f.mana, f.manaMax, 'mana')}<b>${f.mana}/${f.manaMax}</b></div>
      <div class="mini"><span class="lbl">Exaust.</span>${barra(f.san, f.sanMax, 'san')}<b>${f.san}/${f.sanMax}</b></div>
      <div class="mini"><span class="lbl">CA</span><span>${b ? `<small>base ${f.ca} ${fmtMod(b)}</small>` : ''}</span><b>${f.ca + b}</b></div>
      ${f.condicoes.length ? `<div class="chips">${f.condicoes.map(c => `<span class="chip" aria-pressed="true">${esc(c)}</span>`).join('')}</div>` : ''}
      <button class="btn sm dark pj-editar" type="button" data-editar="${i}"><svg class="ic"><use href="#i-quill"/></svg>Editar ficha</button>
      <details data-slot="${i}"${abertos.has(String(i)) ? ' open' : ''}><summary>Ver ficha completa</summary>
        <p><b>Atributos:</b> ${lista(f.atributos, a => `${esc(a.nome)} ${a.valor} (${fmtMod(a.mod)})`)}</p>
        <p><b>Perícias:</b> ${lista(f.pericias, p => `${esc(p.nome)} ${fmtMod(totalPericia(p, f))}`)}</p>
        <p><b>Ataques:</b> ${lista(f.ataques, a => `${esc(a.nome)} ${fmtMod(a.acerto)}, ${esc(a.dano)}${a.tipo ? ' ' + esc(a.tipo.toLowerCase()) : ''}`)}</p>
        <p><b>Magias:</b> ${lista(f.magias, m => `${esc(m.nome)}${m.dano ? ' (' + esc(m.dano) + ')' : ''}`)}</p>
        <p><b>Armadura:</b> ${lista(f.armaduras, a => `${esc(a.nome)} ${fmtMod(a.ca)}${a.equipada ? '' : ' (guardada)'}`)}</p>
        <p><b>Itens:</b> ${lista(f.itens, it => `${esc(it.nome)} x${it.qtd}`)}</p>
        ${f.lore.trim() ? `<p><b>Lore:</b> ${esc(f.lore.slice(0, 500))}${f.lore.length > 500 ? '…' : ''}</p>` : ''}
      </details>
      ${reg.t ? `<p class="sub" style="font-size:.85rem;margin:8px 0 0">Atualizada às ${hora(reg.t)}</p>` : ''}
    </article>`;
  }).join('');
}
function renderMonstros() {
  const box = $('#monList');
  if (!mestre.monstros.length) { box.innerHTML = '<div class="vazio">Nenhum monstro no bestiário. A taverna está tranquila... por enquanto.</div>'; return; }
  box.innerHTML = mestre.monstros.map((m, i) => `
    <div class="mon${m.pv <= 0 ? ' morto' : ''}" data-m="${i}">
      <div class="mon-top"><button class="quadro${m.img ? ' cheio' : ''}" type="button" data-mact="img" aria-label="${m.img ? 'Ver ou trocar' : 'Adicionar'} imagem de ${esc(m.nome || 'monstro')}">${quadroHTML(m.img, 'Imagem do monstro')}</button><label class="sr" for="mn-${i}">Nome do monstro</label><input class="inp" id="mn-${i}" data-mf="nome" value="${esc(m.nome)}" placeholder="Goblin">
        <button class="btn dark icon" type="button" data-mact="dup" aria-label="Duplicar ${esc(m.nome || 'monstro')}" title="Duplicar"><svg class="ic"><use href="#i-copy"/></svg></button>
        <button class="btn icon" type="button" data-mact="rm" aria-label="Remover ${esc(m.nome || 'monstro')}" title="Remover"><svg class="ic"><use href="#i-trash"/></svg></button></div>
      <div class="mon-stats">
        <div class="fld"><label class="lbl" for="mca-${i}">CA</label><input class="inp" id="mca-${i}" data-mf="ca" type="number" inputmode="numeric" value="${m.ca}"></div>
        <div class="fld"><label class="lbl" for="mpv-${i}">PV</label><input class="inp" id="mpv-${i}" data-mf="pv" type="number" inputmode="numeric" value="${m.pv}"></div>
        <div class="fld"><label class="lbl" for="mpm-${i}">PV máx.</label><input class="inp" id="mpm-${i}" data-mf="pvMax" type="number" inputmode="numeric" value="${m.pvMax}"></div>
        <div class="fld"><label class="lbl" for="mini-${i}">Inic.</label><input class="inp" id="mini-${i}" data-mf="ini" data-mmod="1" value="${fmtMod(m.ini)}"></div>
      </div>
      <div class="mon-hp">
        <button class="btn sm" type="button" data-mhp="-5" aria-label="Menos 5 PV">−5</button><button class="btn sm" type="button" data-mhp="-1" aria-label="Menos 1 PV">−1</button>
        <span class="minibar pv"><i style="width:${m.pvMax > 0 ? Math.max(0, Math.min(100, m.pv / m.pvMax * 100)) : 0}%"></i></span>
        <button class="btn sm moss" type="button" data-mhp="1" aria-label="Mais 1 PV">+1</button><button class="btn sm moss" type="button" data-mhp="5" aria-label="Mais 5 PV">+5</button>
      </div>
      <div class="row-acts"><button class="btn sm dark" type="button" data-mact="ini"><svg class="ic"><use href="#i-d20"/></svg>Rolar iniciativa</button></div>
      <h4>Ataques</h4>
      ${m.ataques.map((a, j) => `<div class="mon-atk" data-a="${j}">
        <div class="fld w6 w2m"><label class="lbl" for="ma-${i}-${j}">Ataque</label><input class="inp" id="ma-${i}-${j}" data-af="nome" value="${esc(a.nome)}" placeholder="Cimitarra"></div>
        <div class="fld w2 w1m"><label class="lbl" for="mac-${i}-${j}">Acerto</label><input class="inp" id="mac-${i}-${j}" data-af="acerto" data-mmod="1" value="${fmtMod(a.acerto)}"></div>
        <div class="fld w2 w1m"><label class="lbl" for="mad-${i}-${j}">Dano</label><input class="inp" id="mad-${i}-${j}" data-af="dano" value="${esc(a.dano)}" placeholder="1d6+2"></div>
        <div class="fld w2 w2m"><label class="lbl" for="mat-${i}-${j}">Tipo</label><select class="inp" id="mat-${i}-${j}" data-af="tipo">${opcoesHTML(TIPOS_DANO, a.tipo, '—')}</select></div>
        <div class="acts"><button class="btn sm" type="button" data-mact="acertar"><svg class="ic"><use href="#i-target"/></svg>Acertar</button><button class="btn sm moss" type="button" data-mact="dano"><svg class="ic"><use href="#i-drop"/></svg>Dano</button><button class="btn sm ghost icon" type="button" data-mact="rm-atk" aria-label="Remover ataque"><svg class="ic"><use href="#i-trash"/></svg></button></div>
      </div>`).join('')}
      <div class="add-row" style="margin-top:8px"><button class="btn ghost sm" type="button" data-mact="add-atk"><svg class="ic"><use href="#i-plus"/></svg>Ataque</button></div>
      <h4>Habilidades e notas</h4>
      <label class="sr" for="mno-${i}">Habilidades e notas</label><textarea class="inp" id="mno-${i}" data-mf="notas" rows="2" placeholder="Ataque furtivo, resistência a fogo...">${esc(m.notas)}</textarea>
    </div>`).join('');
  requestAnimationFrame(() => $$('textarea.inp', box).forEach(autoAltura));
}
function ligarMestre() {
  const box = $('#monList');
  box.addEventListener('input', e => {
    const el = e.target, card = el.closest('.mon'); if (!card) return;
    const m = mestre.monstros[+card.dataset.m];
    if (el.dataset.mf) {
      const k = el.dataset.mf;
      if (k === 'nome' || k === 'notas') m[k] = el.value;
      else if (el.dataset.mmod) { if (/^[+-]?\d+$/.test(el.value.trim())) m[k] = num(el.value, 0); }
      else m[k] = num(el.value, 0);
      if (k === 'pv' || k === 'pvMax') atualizarBarraMonstro(card, m);
      if (el.tagName === 'TEXTAREA') autoAltura(el);
    } else if (el.dataset.af) {
      const a = m.ataques[+el.closest('.mon-atk').dataset.a], k = el.dataset.af;
      if (k === 'acerto') { if (/^[+-]?\d+$/.test(el.value.trim())) a.acerto = num(el.value, 0); } else a[k] = el.value;
    }
    salvarMestre();
  });
  box.addEventListener('change', e => {
    const el = e.target; if (!el.dataset.mmod) return;
    const card = el.closest('.mon'), m = mestre.monstros[+card.dataset.m];
    el.value = fmtMod(el.dataset.af ? m.ataques[+el.closest('.mon-atk').dataset.a].acerto : m.ini);
  });
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const card = b.closest('.mon'); if (!card) return;
    const i = +card.dataset.m, m = mestre.monstros[i], nome = m.nome || 'Monstro';
    if (b.dataset.mhp) { m.pv += +b.dataset.mhp; $('[data-mf="pv"]', card).value = m.pv; atualizarBarraMonstro(card, m); salvarMestre(); return; }
    const act = b.dataset.mact; if (!act) return;
    const atkEl = b.closest('.mon-atk'), a = atkEl ? m.ataques[+atkEl.dataset.a] : null;
    if (act === 'img') {
      const v = await editarImagem(m.img, nome, 480), alvo = mestre.monstros[i];
      if (v !== undefined && papel === 'mestre' && alvo && guardarImagem(alvo, 'img', v)) { renderMonstros(); salvarMestre(); }
    } else if (act === 'dup') {
      const copia = normMonstro(JSON.parse(JSON.stringify(m)));
      const mt = copia.nome.match(/^(.*?)(\d+)$/); copia.nome = mt ? mt[1] + (+mt[2] + 1) : (copia.nome ? copia.nome + ' 2' : '');
      copia.pv = copia.pvMax; mestre.monstros.splice(i + 1, 0, copia); renderMonstros(); salvarMestre();
    } else if (act === 'rm') {
      if (await confirmar('Remover monstro', `Remover "${nome}" do bestiário?`, 'Remover')) { mestre.monstros.splice(i, 1); renderMonstros(); salvarMestre(); }
    } else if (act === 'ini') {
      rolar([{ tipo: 'd', qtd: 1, faces: 20, sinal: 1 }, { tipo: 'k', valor: m.ini, rot: 'iniciativa' }], 'normal', `${nome} · iniciativa`);
    } else if (act === 'add-atk') { m.ataques.push({ nome: '', acerto: 0, dano: '', tipo: '' }); renderMonstros(); salvarMestre(); }
    else if (act === 'rm-atk' && a) { m.ataques.splice(+atkEl.dataset.a, 1); renderMonstros(); salvarMestre(); }
    else if (act === 'acertar' && a) rolar([{ tipo: 'd', qtd: 1, faces: 20, sinal: 1 }, { tipo: 'k', valor: a.acerto, rot: 'acerto' }], rol.adv, `${nome} · ${a.nome || 'ataque'} (acerto)`);
    else if (act === 'dano' && a) rolarExpr(a.dano, `${nome} · ${a.nome || 'ataque'} (dano${a.tipo ? ' ' + a.tipo.toLowerCase() : ''})`);
  });
  $('#monAdd').addEventListener('click', () => {
    mestre.monstros.push(normMonstro({ nome: '', ataques: [{ nome: '', acerto: 0, dano: '', tipo: '' }] }));
    renderMonstros(); salvarMestre();
    const n = $('#monList .mon:last-child [data-mf="nome"]'); if (n) n.focus();
  });
  $('#fMNotas').addEventListener('input', e => { mestre.notas = e.target.value; salvarMestre(); });
  $('#pjGrid').addEventListener('click', async e => { const b = e.target.closest('[data-editar]'); if (!b || b.disabled) return; b.disabled = true; await abrirFichaMestre(+b.dataset.editar); b.disabled = false; });
  $('#btnVoltarMestre').addEventListener('click', voltarAoMestre);
  $('#feedFiltro').addEventListener('change', () => renderFeed(true));
  $('#feedLimpar').addEventListener('click', async () => {
    if (!await confirmar('Limpar rolagens', nuvem.ligado() ? 'Apagar o histórico de rolagens de TODOS os jogadores no servidor?' : 'Apagar o histórico de rolagens salvo neste aparelho?', 'Apagar')) return;
    if (nuvem.ligado()) { try { await nuvem.req('DELETE', 'rolagens'); } catch (e) { tratarErroNuvem(e); toast('Não foi possível limpar no servidor.', 'erro'); return; } }
    else { JOGADORES.forEach((_, i) => store.del(kHist(i))); }
    store.del(kHist('mestre')); hist = []; renderHist(); feedAssin = ''; feedUltimoT = 0; feedDados = []; atualizarFeed();
  });
}
function atualizarBarraMonstro(card, m) {
  $('.mon-hp .minibar i', card).style.width = (m.pvMax > 0 ? Math.max(0, Math.min(100, m.pv / m.pvMax * 100)) : 0) + '%';
  card.classList.toggle('morto', m.pv <= 0);
}
