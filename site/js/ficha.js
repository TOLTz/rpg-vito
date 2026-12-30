/* ============================ ficha: render ============================ */
function renderFicha() {
  $$('[data-f]').forEach(el => { el.value = ficha[el.dataset.f] ?? ''; });
  renderAtributos(); renderConds();
  Object.keys(LISTAS).forEach(renderLista);
  renderFoto(); atualizarVitais(); atualizarCA(); atualizarCabecalho(); montarSelectAttr();
  $$('.busca-slot').forEach(b => b.dispatchEvent(new Event('reset-busca')));
  requestAnimationFrame(() => $$('textarea.inp').forEach(autoAltura));
}
function atualizarCabecalho() {
  $('#hdrNome').textContent = ficha.nome.trim() || 'Personagem sem nome';
  $('#hdrJog').textContent = slot == null ? '' : nomeJog(slot, ficha);
  $('#barraNome').textContent = ficha.nome.trim() || nomeJog(slot ?? 0, ficha);
}
function atualizarVitais() {
  for (const [k, max] of [['pv', 'pvMax'], ['mana', 'manaMax'], ['san', 'sanMax']]) {
    const box = $(`.vital[data-v="${k}"]`), atual = ficha[k], m = ficha[max];
    const pct = m > 0 ? Math.max(0, Math.min(1, atual / m)) : 0;
    const liq = $('.liquid', box);
    if (liq) liq.style.width = `calc(${(pct * 100).toFixed(1)}% - ${pct * 6}px)`;
    $$('.nivel', box).forEach(el => { el.style.transform = `translateY(${((1 - pct) * 100).toFixed(1)}px)`; }); // px = unidades do viewBox (altura 100)
    $('[data-txt]', box).textContent = `${atual} / ${m}`;
    $('[data-pct]', box).textContent = `${Math.round(pct * 100)}%`;
    const vial = $('[role=meter]', box); vial.setAttribute('aria-valuenow', atual); vial.setAttribute('aria-valuemax', m);
    box.classList.toggle('baixo', pct <= 0.25);
  }
}
function renderAtributos() {
  $('#attrs').innerHTML = ficha.atributos.map((a, i) => `
    <div class="attr${a.modManual ? ' manual' : ''}" data-i="${i}">
      <button class="attr-x" type="button" data-act="rm-attr" aria-label="Remover ${esc(a.nome || 'atributo')}"><svg class="ic"><use href="#i-trash"/></svg></button>
      <input class="attr-nome" data-a="nome" value="${esc(a.nome)}" placeholder="Atributo" aria-label="Nome do atributo">
      <div class="medal"><input class="attr-val" data-a="valor" type="number" inputmode="numeric" value="${a.valor}" aria-label="Valor de ${esc(a.nome)}"></div>
      <div class="mod-row"><input class="attr-mod" data-a="mod" value="${fmtMod(a.mod)}" aria-label="Modificador de ${esc(a.nome)}" title="${a.modManual ? 'Modificador manual' : 'Calculado automaticamente'}">
        <button class="mod-auto" type="button" data-act="auto" title="Voltar ao cálculo automático" aria-label="Recalcular modificador automaticamente"><svg class="ic"><use href="#i-auto"/></svg></button></div>
      <button class="btn sm attr-roll" type="button" data-act="roll-attr"><svg class="ic"><use href="#i-d20"/></svg>Rolar d20</button>
    </div>`).join('');
}
const quadroHTML = (v, rot) => v ? `<img src="${esc(v)}" alt="${esc(rot)}">` : `<svg class="ic" aria-hidden="true"><use href="#i-foto"/></svg>Adicionar`;
function renderFoto() {
  const q = $('#fotoPers'); q.classList.toggle('cheio', !!ficha.foto);
  q.innerHTML = quadroHTML(ficha.foto, 'Foto do personagem'); q.setAttribute('aria-label', ficha.foto ? 'Ver ou trocar a foto do personagem' : 'Adicionar foto do personagem');
}
function campoHTML(lista, c, v, i) {
  const id = `f-${lista}-${i}-${c.k}`;
  let ctl;
  if (c.t === 'img') return `<div class="fld f-img ${c.w}"><span class="lbl">${c.rot}</span><button class="quadro${v ? ' cheio' : ''}" type="button" data-act="img" aria-label="${v ? 'Ver ou trocar' : 'Adicionar'} imagem da arma">${quadroHTML(v, 'Imagem da arma')}</button></div>`;
  if (c.t === 'area') ctl = `<textarea class="inp" id="${id}" data-c="${c.k}" rows="2" placeholder="${esc(c.ph || '')}">${esc(v)}</textarea>`;
  else if (c.t === 'num') ctl = `<input class="inp" id="${id}" data-c="${c.k}" type="number" inputmode="numeric" value="${esc(v)}">`;
  else if (c.t === 'mod') ctl = `<input class="inp" id="${id}" data-c="${c.k}" data-mod="1" value="${esc(fmtMod(v))}">`;
  else if (c.t === 'bool') return `<div class="fld ${c.w}"><span class="lbl">${c.rot}</span><label class="chk"><input type="checkbox" id="${id}" data-c="${c.k}"${v ? ' checked' : ''}>Conta na CA</label></div>`;
  else if (c.t === 'sel') ctl = `<select class="inp" id="${id}" data-c="${c.k}">${opcoesHTML(typeof c.opcoes === 'function' ? c.opcoes() : c.opcoes, v, c.k === 'atributo' ? 'Nenhum' : '—')}</select>`;
  else ctl = `<input class="inp" id="${id}" data-c="${c.k}" value="${esc(v)}" placeholder="${esc(c.ph || '')}">`;
  return `<div class="fld ${c.w}"><label class="lbl" for="${id}">${c.rot}</label>${ctl}</div>`;
}
function opcoesHTML(op, v, vazio) {
  const grupos = Array.isArray(op[0]) ? op : [[null, op]];
  const todos = grupos.flatMap(g => g[1]);
  let o = `<option value="">${vazio}</option>`;
  if (v && !todos.includes(v)) o += `<option value="${esc(v)}" selected>${esc(v)}</option>`;
  return o + grupos.map(([g, l]) => { const ops = l.map(x => `<option value="${esc(x)}"${x === v ? ' selected' : ''}>${esc(x)}</option>`).join(''); return g ? `<optgroup label="${esc(g)}">${ops}</optgroup>` : ops; }).join('');
}
function acoesHTML(tipo, r) {
  if (tipo === 'ataque') return `<div class="row-acts"><button class="btn sm" type="button" data-act="acertar"><svg class="ic"><use href="#i-target"/></svg>Acertar</button><button class="btn sm moss" type="button" data-act="dano"><svg class="ic"><use href="#i-drop"/></svg>Dano</button></div>`;
  if (tipo === 'magia') return `<div class="row-acts"><button class="btn sm moss" type="button" data-act="dano"><svg class="ic"><use href="#i-drop"/></svg>Rolar dano</button></div>`;
  if (tipo === 'pericia') return `<div class="row-acts"><span class="pill" data-total title="Total da perícia">${fmtMod(totalPericia(r))}</span><button class="btn sm" type="button" data-act="pericia"><svg class="ic"><use href="#i-d20"/></svg>Rolar d20</button></div>`;
  return '';
}
function renderLista(lista) {
  const def = LISTAS[lista], box = $(`[data-lista="${lista}"]`), linhas = ficha[lista];
  if (!linhas.length) { box.innerHTML = `<div class="vazio">${def.vazio}</div>`; return; }
  box.innerHTML = linhas.map((r, i) => `
    <div class="row-card" data-i="${i}">
      <div class="row-grid">${def.campos.map(c => campoHTML(lista, c, r[c.k], i)).join('')}</div>
      ${acoesHTML(def.acoes, r)}
      <button class="row-x" type="button" data-act="rm-row" aria-label="Remover ${def.add}"><svg class="ic"><use href="#i-trash"/></svg></button>
    </div>`).join('');
  requestAnimationFrame(() => $$('textarea.inp', box).forEach(autoAltura));
}
function atualizarTotaisPericias() {
  $$('[data-lista="pericias"] .row-card').forEach(card => { const p = ficha.pericias[+card.dataset.i]; const el = $('[data-total]', card); if (p && el) el.textContent = fmtMod(totalPericia(p)); });
}
function atualizarCA() {
  const b = bonusArmaduras(ficha);
  $('#caTotal').textContent = ficha.ca + b;
  $('#caArm').textContent = `${fmtMod(b)} de armaduras = ${ficha.ca + b}`;
}
function renderConds() {
  const ativas = new Set(ficha.condicoes);
  const extras = ficha.condicoes.filter(c => !CONDICOES.includes(c));
  $('#conds').innerHTML = CONDICOES.map(c => `<button type="button" class="chip" data-cond="${esc(c)}" aria-pressed="${ativas.has(c)}">${esc(c)}</button>`).join('')
    + extras.map(c => `<button type="button" class="chip custom" data-cond="${esc(c)}" aria-pressed="true" aria-label="Remover ${esc(c)}">${esc(c)}</button>`).join('');
}
function autoAltura(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

/* ============================ salvar ============================ */
let saveT = null;
function estadoSalvo(tipo) {
  const el = $('#saveState'); el.classList.remove('salvando', 'erro');
  if (tipo) el.classList.add(tipo);
  if (tipo === 'local') el.classList.add('erro');
  $('span', el).textContent = tipo === 'salvando' ? 'Salvando...' : tipo === 'erro' ? 'Erro ao salvar!' : tipo === 'local' ? 'Salvo só neste aparelho'
    : nuvem.ligado() ? (nuvem.online ? 'Salvo na nuvem' : 'Salvo (offline)') : 'Salvo';
}
function salvar() { estadoSalvo('salvando'); clearTimeout(saveT); saveT = setTimeout(salvarAgora, 300); }
function salvarAgora() {
  clearTimeout(saveT); saveT = null;
  if (slot == null || papel !== 'jogador') return;
  if (!store.set(kFicha(slot), ficha)) { estadoSalvo('erro'); return; }
  store.set(kFichaT(slot), novaData(aberta ? aberta.t : 0));
  if (nuvem.ligado()) agendarNuvem(); else estadoSalvo(null);
}

/* ============================ eventos da ficha ============================ */
function ligarFicha() {
  const sheet = $('#sheet');
  sheet.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.f) {
      const k = el.dataset.f;
      ficha[k] = el.dataset.t === 'num' ? num(el.value, 0) : el.value;
      if (['pv', 'pvMax', 'mana', 'manaMax', 'san', 'sanMax'].includes(k)) atualizarVitais();
      if (k === 'ca') atualizarCA();
      if (k === 'nome' || k === 'jogador') atualizarCabecalho();
      salvar(); return;
    }
    const card = el.closest('.attr');
    if (card && el.dataset.a) {
      const a = ficha.atributos[+card.dataset.i];
      if (el.dataset.a === 'nome') a.nome = el.value;
      else if (el.dataset.a === 'valor') {
        a.valor = num(el.value, 0);
        if (!a.modManual) { a.mod = modDe(a.valor); $('.attr-mod', card).value = fmtMod(a.mod); }
      } else if (el.dataset.a === 'mod') {
        const v = el.value.trim();
        if (/^[+-]?\d+$/.test(v)) { a.mod = num(v, 0); a.modManual = a.mod !== modDe(a.valor) || a.modManual; card.classList.toggle('manual', a.modManual); }
      }
      montarSelectAttr(); atualizarTotaisPericias();
      if (el.dataset.a === 'nome') renderLista('pericias');
      salvar(); return;
    }
    const row = el.closest('.row-card');
    if (row && el.dataset.c && row.parentElement.dataset.lista) {
      const lista = row.parentElement.dataset.lista, c = LISTAS[lista].campos.find(x => x.k === el.dataset.c);
      const linha = ficha[lista][+row.dataset.i];
      linha[c.k] = c.t === 'bool' ? el.checked : ehNum(c) ? num(el.value, 0) : el.value;
      if (el.tagName === 'TEXTAREA') autoAltura(el);
      if (lista === 'armaduras') atualizarCA();
      if (lista === 'pericias') { const p = $('[data-total]', row); if (p) p.textContent = fmtMod(totalPericia(linha)); }
      salvar();
    }
  });
  $('#condForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#condNova').value.trim(); if (!v) return;
    if (!ficha.condicoes.includes(v)) ficha.condicoes.push(v);
    $('#condNova').value = ''; renderConds(); salvar();
  });
  sheet.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.a === 'mod') { const a = ficha.atributos[+el.closest('.attr').dataset.i]; el.value = fmtMod(a.mod); }
    if (el.dataset.mod) { const row = el.closest('.row-card'); const lista = row.parentElement.dataset.lista; el.value = fmtMod(ficha[lista][+row.dataset.i][el.dataset.c]); }
    if (el.dataset.t === 'num') el.value = ficha[el.dataset.f];
  });
  sheet.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cond !== undefined) {
      const c = b.dataset.cond, i = ficha.condicoes.indexOf(c);
      if (i >= 0) ficha.condicoes.splice(i, 1); else ficha.condicoes.push(c);
      renderConds(); salvar(); return;
    }
    if (b.dataset.adj) {
      const k = b.dataset.adj; ficha[k] += +b.dataset.d;
      $(`[data-f="${k}"]`).value = ficha[k]; atualizarVitais(); salvar(); return;
    }
    if (b.id === 'addAttr') {
      ficha.atributos.push({ nome: '', valor: 10, mod: 0, modManual: false });
      renderAtributos(); montarSelectAttr(); salvar();
      const ultimo = $('#attrs .attr:last-child .attr-nome'); if (ultimo) ultimo.focus();
      return;
    }
    if (b.dataset.add) {
      const lista = b.dataset.add; ficha[lista].push(linhaVazia(lista)); renderLista(lista); salvar();
      const c = $(`[data-lista="${lista}"] .row-card:last-child input`); if (c) c.focus();
      return;
    }
    const act = b.dataset.act; if (!act) return;
    if (act === 'foto') {
      const s = slot, v = await editarImagem(ficha.foto, ficha.nome.trim() || 'Foto do personagem', 480);
      if (v !== undefined && slot === s && guardarImagem(ficha, 'foto', v)) { renderFoto(); salvar(); }
      return;
    }
    const card = b.closest('.attr');
    if (card) {
      const i = +card.dataset.i, a = ficha.atributos[i];
      if (act === 'roll-attr') rolar([{ tipo: 'd', qtd: 1, faces: 20, sinal: 1 }, { tipo: 'k', valor: a.mod, rot: a.nome || 'atributo' }], rol.adv, `Teste de ${a.nome || 'atributo'}`);
      else if (act === 'auto') { a.modManual = false; a.mod = modDe(a.valor); renderAtributos(); montarSelectAttr(); salvar(); }
      else if (act === 'rm-attr') {
        if (await confirmar('Remover atributo', `Remover "${a.nome || 'atributo sem nome'}" da ficha?`, 'Remover')) {
          const j = ficha.atributos.indexOf(a); if (j < 0) { toast('A ficha mudou enquanto isso. Tente de novo.', 'erro'); return; }
          ficha.atributos.splice(j, 1); renderAtributos(); $('#rAttr').value = ''; montarSelectAttr(); renderLista('pericias'); salvar();
        }
      }
      atualizarTotaisPericias();
      return;
    }
    const row = b.closest('.row-card');
    if (row && row.parentElement.dataset.lista) {
      const lista = row.parentElement.dataset.lista, i = +row.dataset.i, r = ficha[lista][i];
      if (act === 'rm-row') {
        const temAlgo = Object.values(r).some(v => typeof v === 'string' && v.trim());
        if (!temAlgo || await confirmar('Remover', `Remover "${r.nome || 'linha sem nome'}"?`, 'Remover')) {
          const j = ficha[lista].indexOf(r); if (j < 0) { toast('A ficha mudou enquanto isso. Tente de novo.', 'erro'); return; }
          ficha[lista].splice(j, 1); renderLista(lista); if (lista === 'armaduras') atualizarCA(); salvar();
        }
      } else if (act === 'img') {
        const s = slot, v = await editarImagem(r.img, r.nome.trim() || 'Imagem da arma', 360), alvo = r;
        if (v !== undefined && slot === s && !ficha[lista].includes(r)) toast('A ficha mudou enquanto isso. Tente de novo.', 'erro');
        else if (v !== undefined && slot === s && guardarImagem(alvo, 'img', v)) { renderLista(lista); salvar(); }
      } else if (act === 'acertar') {
        rolar([{ tipo: 'd', qtd: 1, faces: 20, sinal: 1 }, { tipo: 'k', valor: r.acerto, rot: 'acerto' }], rol.adv, `${r.nome || 'Ataque'} · acerto`);
      } else if (act === 'dano') {
        rolarExpr(r.dano, `${r.nome || (lista === 'magias' ? 'Magia' : 'Ataque')} · dano${r.tipo ? ' (' + r.tipo.toLowerCase() + ')' : ''}`);
      } else if (act === 'pericia') {
        const termos = [{ tipo: 'd', qtd: 1, faces: 20, sinal: 1 }];
        if (r.atributo) termos.push({ tipo: 'k', valor: modAtributo(r.atributo), rot: r.atributo });
        if (r.bonus) termos.push({ tipo: 'k', valor: r.bonus, rot: 'bônus' });
        rolar(termos, rol.adv, `Perícia: ${r.nome || 'sem nome'}`);
      }
    }
  });
}
