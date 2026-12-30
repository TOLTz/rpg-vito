/* ============================ UI do rolador ============================ */
const rol = { faces: 20, adv: 'normal' };
let tokenRolagem = 0, ultimoAvisoApi = 0;
const ehDesktop = () => window.matchMedia('(min-width:1100px)').matches;

function montarPicker() {
  $('#picker').innerHTML = DADOS.map(f => `<button type="button" class="pick" role="radio" data-faces="${f}" aria-checked="${f === rol.faces}" aria-label="d${f}">${dieSVG(f, f)}<span>d${f}</span></button>`).join('');
}
function atualizarRoladorUI() {
  $$('#picker .pick').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.faces === rol.faces)));
  const d20 = rol.faces === 20;
  if (!d20 && rol.adv !== 'normal') rol.adv = 'normal';
  $$('#rAdv button').forEach(b => { b.setAttribute('aria-checked', String(b.dataset.adv === rol.adv)); b.disabled = !d20 && b.dataset.adv !== 'normal'; });
  const qtdEl = $('#rQtd'); const usaAdv = d20 && rol.adv !== 'normal';
  qtdEl.disabled = usaAdv; $$('[data-step="rQtd"]').forEach(b => b.disabled = usaAdv);
  $('#advHint').textContent = !d20 ? 'Vantagem e desvantagem valem só para o d20.' : usaAdv ? (rol.adv === 'van' ? 'Rola 2d20 e fica com o maior.' : 'Rola 2d20 e fica com o menor.') : '';
  const q = usaAdv ? 1 : Math.max(1, Math.min(100, num(qtdEl.value, 1)));
  const m = num($('#rMod').value, 0) + attrSelecionado().mod;
  $('#rRolarTxt').textContent = `Rolar ${q}d${rol.faces}${m ? (m > 0 ? '+' : '') + m : ''}`;
}
function attrSelecionado() {
  const v = $('#rAttr').value; if (v === '') return { nome: '', mod: 0 };
  const a = ficha.atributos[+v]; return a ? { nome: a.nome || 'Atributo', mod: a.mod } : { nome: '', mod: 0 };
}
function montarSelectAttr() {
  const sel = $('#rAttr'), atual = sel.value;
  sel.innerHTML = '<option value="">Nenhum</option>' + ficha.atributos.map((a, i) => `<option value="${i}">${esc(a.nome || 'Atributo ' + (i + 1))} (${fmtMod(a.mod)})</option>`).join('');
  if (atual !== '' && +atual < ficha.atributos.length) sel.value = atual;
  atualizarRoladorUI();
}
function rolarDoPainel() {
  const usaAdv = rol.faces === 20 && rol.adv !== 'normal';
  const qtd = usaAdv ? 1 : Math.max(1, Math.min(100, num($('#rQtd').value, 1)));
  $('#rQtd').value = qtd;
  const termos = [{ tipo: 'd', qtd, faces: rol.faces, sinal: 1 }];
  const m = num($('#rMod').value, 0); if (m) termos.push({ tipo: 'k', valor: m, rot: 'mod.' });
  const at = attrSelecionado(); if (at.nome) termos.push({ tipo: 'k', valor: at.mod, rot: at.nome });
  rolar(termos, rol.adv, `${qtd}d${rol.faces}${at.nome ? ' · ' + at.nome : ''}`);
}
function rolarExpr(expr, rotulo, d20comAdv = false) {
  const termos = parseExpr(expr);
  if (!termos) { toast(`Expressão inválida: "${expr || 'vazia'}". Use algo como 1d8+3.`, 'erro'); return; }
  rolar(termos, d20comAdv ? rol.adv : 'normal', rotulo);
}
// com a API ligada quem sorteia é o servidor; sem ela, ou se ela falhar, sorteia aqui
async function rolar(termos, adv, rotulo) {
  if (!API_URL || !nuvem.ligado()) return mostrarRolagem(executar(termos, adv, rotulo));
  const p = papel, s = slot; let r;
  abrirPainel(); tokenRolagem++;
  $('#stage').classList.remove('crit', 'falha');
  $('#stage').innerHTML = `<div class="stage-rot">${esc(rotulo)}</div><div class="stage-idle">Rolando...</div>`;
  try { r = normRolagem(await pedirRolagem(termos, adv, rotulo)); }
  catch (e) {
    console.warn('api:', e);
    if (Date.now() - ultimoAvisoApi > 60000) { ultimoAvisoApi = Date.now(); toast('O servidor de dados não respondeu: rolando neste aparelho.', 'erro'); }
    r = executar(termos, adv, rotulo);
  }
  if (papel === p && slot === s) mostrarRolagem(r); // saiu da ficha enquanto esperava
}
async function mostrarRolagem(r) {
  abrirPainel();
  const meu = ++tokenRolagem;
  const stage = $('#stage');
  stage.classList.remove('crit', 'falha');
  void stage.offsetWidth;
  const todos = []; r.grupos.forEach(g => g.rol.forEach(x => todos.push({ ...x, faces: g.faces, chave: !x.fora && r.nat })));
  const MAX = 24, vis = todos.slice(0, MAX);
  stage.innerHTML = `<div class="stage-rot">${esc(r.rotulo)}</div><div class="tray">${vis.map((d, i) =>
    `<div class="die rolando${d.fora ? '' : ''}" style="--dur:${900 + (i % 5) * 70}ms;--tx:${(i % 2 ? 1 : -1) * (20 + (i * 13) % 30)}px" data-i="${i}">${dieSVG(d.faces, rnd(d.faces))}</div>`).join('')}${todos.length > MAX ? `<span class="mais">+${todos.length - MAX}</span>` : ''}</div><div class="resultado"></div>`;
  const dieEls = $$('.die', stage);
  if (!movReduzido.matches) {
    let t = 0, passo = 45;
    while (t < 880) {
      await dormir(passo); if (meu !== tokenRolagem) return;
      dieEls.forEach((el, i) => { const tx = el.querySelector('text'); if (tx) tx.textContent = rnd(vis[i].faces); });
      t += passo; passo = Math.min(160, passo * 1.13);
    }
    await dormir(Math.max(0, 1000 - t)); if (meu !== tokenRolagem) return;
  }
  dieEls.forEach((el, i) => {
    const d = vis[i]; el.innerHTML = dieSVG(d.faces, d.v);
    el.classList.remove('rolando'); el.classList.add('pousou');
    if (d.fora) el.classList.add('descartado');
    if (d.chave) el.classList.add('chave');
  });
  const flag = r.nat === 'crit' ? '<div class="flag">20 natural!</div>' : r.nat === 'falha' ? '<div class="flag">1 natural...</div>' : '';
  $('.resultado', stage).innerHTML = `<div class="breakdown">${detalheHTML(r)}</div><div class="total"><span class="total-lbl">Total</span>${r.total}</div>${flag}`;
  if (r.nat) stage.classList.add(r.nat);
  hist.unshift(r); hist = hist.slice(0, 30); store.set(kHistAtual(), hist); renderHist();
  publicarRolagem(r);
  if (papel === 'mestre' && abaAtual() === 'm-rolagens') setTimeout(atualizarFeed, 600);
}
const kHistAtual = () => kHist(papel === 'mestre' || mestreEdita ? 'mestre' : slot);
const abaAtual = () => { const t = $('.tab[aria-selected="true"]'); return t ? t.dataset.tab : ''; };
function renderHist() {
  const ol = $('#hist');
  ol.innerHTML = hist.map(r => {
    const hora = new Date(r.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `<li class="${r.nat || ''}"><div class="h-rot">${esc(r.rotulo)}<time>${hora}</time></div><div class="h-det">${detalheHTML(r)}</div><div class="h-tot">${r.total}</div></li>`;
  }).join('');
  $('#histVazio').hidden = hist.length > 0;
}
function abrirPainel() {
  if (ehDesktop()) return;
  $('#dicePanel').classList.add('aberto'); $('#veil').classList.add('on');
  $('#fab').setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden';
}
function fecharPainel() {
  $('#dicePanel').classList.remove('aberto'); $('#veil').classList.remove('on');
  $('#fab').setAttribute('aria-expanded', 'false'); document.body.style.overflow = '';
}
