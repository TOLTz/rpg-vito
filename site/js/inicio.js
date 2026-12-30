/* ============================ início ============================ */
function iniciar() {
  document.title = TITULO_CAMPANHA;
  if (API_URL) fetch(`${API_URL}/api/saude`).catch(() => {}); // acorda o servidor antes da primeira rolagem
  $('#gateTitulo').textContent = TITULO_CAMPANHA; $('#hdrCamp').textContent = TITULO_CAMPANHA;
  decorar(); montarPicker(); ligarFicha(); ligarMestre();
  $$('.busca-slot').forEach(montarBusca);

  $('#gateForm').addEventListener('submit', async e => {
    e.preventDefault();
    const n = $('#gateForm'), btn = $('.btn', n), senha = $('#gateSenha').value;
    let novo = null;
    $('#gateErro').textContent = '';
    if (nuvem.ativo()) {
      btn.disabled = true; btn.textContent = 'Batendo...';
      const [m, j] = await Promise.allSettled([nuvem.entrar(FIREBASE.contaMestre, senha), nuvem.entrar(FIREBASE.contaMesa, senha)]);
      btn.disabled = false; btn.textContent = 'Bater à porta';
      if (m.status === 'fulfilled') { nuvem.cred = m.value; novo = 'mestre'; }
      else if (j.status === 'fulfilled') { nuvem.cred = j.value; novo = 'jogador'; }
      else if (!(m.reason && m.reason.auth) && !(j.reason && j.reason.auth)) { $('#gateErro').textContent = 'Sem conexão com a taverna. Verifique a internet.'; return; }
      if (novo) nuvem.marcar(true);
    } else {
      const s = senha.trim();
      if (SENHA_MESTRE && s === String(SENHA_MESTRE).trim()) novo = 'mestre';
      else if (SENHA && s === String(SENHA).trim()) novo = 'jogador';
    }
    if (!novo) {
      $('#gateErro').textContent = 'A porta permanece fechada.';
      n.classList.remove('tremor'); void n.offsetWidth; n.classList.add('tremor');
      $('#gateSenha').select(); return;
    }
    papel = novo; slot = null; salvarSessao();
    $('#gateSenha').blur(); $('#gateSenha').value = '';
    const g = $('#gate'); g.classList.add('aberto');
    setTimeout(() => {
      g.classList.add('sumindo');
      if (papel === 'mestre') entrarMestre(); else mostrarSlots();
      g.hidden = false; setTimeout(() => { g.hidden = true; }, 650);
    }, movReduzido.matches ? 0 : 1150);
  });

  $('#slotGrid').addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (b) sentar(+b.dataset.slot); });
  $('#slotsSair').addEventListener('click', sair);

  $('#menuBtn').addEventListener('click', e => { e.stopPropagation(); const a = $('#acoes').classList.toggle('aberto'); $('#menuBtn').setAttribute('aria-expanded', String(a)); });
  document.addEventListener('click', e => { if (!e.target.closest('#acoes') && !e.target.closest('#menuBtn')) fecharMenu(); });
  $('#btnExport').addEventListener('click', exportarPDF);
  $('#btnImport').addEventListener('click', () => { fecharMenu(); $('#filePdf').value = ''; $('#filePdf').click(); });
  $('#filePdf').addEventListener('change', e => importarPDF(e.target.files[0]));
  $('#btnTrocar').addEventListener('click', trocarJogador);
  $('#btnSair').addEventListener('click', sair);
  $('#btnReset').addEventListener('click', resetarFicha);

  $('#tabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) irAba(t.dataset.tab); });
  $('#tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const tabs = $$('.tab').filter(t => getComputedStyle(t).display !== 'none'), i =tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    e.preventDefault(); irAba(tabs[j].dataset.tab, true);
  });

  $('#picker').addEventListener('click', e => { const b = e.target.closest('.pick'); if (!b) return; rol.faces = +b.dataset.faces; atualizarRoladorUI(); });
  $('#rAdv').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; rol.adv = b.dataset.adv; atualizarRoladorUI(); });
  $$('[data-step]').forEach(b => b.addEventListener('click', () => {
    const el = $('#' + b.dataset.step); let v = num(el.value, 0) + +b.dataset.d;
    if (b.dataset.step === 'rQtd') v = Math.max(1, Math.min(100, v));
    el.value = v; atualizarRoladorUI();
  }));
  ['#rQtd', '#rMod', '#rAttr'].forEach(s => $(s).addEventListener('input', atualizarRoladorUI));
  $('#rRolar').addEventListener('click', rolarDoPainel);
  $('#histLimpar').addEventListener('click', async () => { if (!hist.length) return; if (await confirmar('Limpar histórico', 'Apagar todas as rolagens do histórico?', 'Limpar')) { hist = []; store.set(kHistAtual(), hist); renderHist(); } });
  $('#fab').addEventListener('click', () => $('#dicePanel').classList.contains('aberto') ? fecharPainel() : abrirPainel());
  $('#dpClose').addEventListener('click', fecharPainel);
  $('#veil').addEventListener('click', fecharPainel);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').hidden) { fecharPainel(); fecharMenu(); } });
  window.matchMedia('(min-width:1100px)').addEventListener('change', () => fecharPainel());
  window.addEventListener('pagehide', descarregar);
  document.addEventListener('visibilitychange', () => { if (document.hidden) descarregar(); else sincronizar(); });
  window.addEventListener('online', () => { if (nuvem.ligado()) { if (papel === 'jogador' && slot != null) sincronizar(); else if (papel === 'mestre') puxarMestre(); } });

  const s = store.get(K_SESSAO, null);
  const valida = s && (s.papel === 'mestre' || s.papel === 'jogador') && (nuvem.ativo() ? !!(s.cred && s.cred.refresh) : s.h === hashPapel(s.papel));
  if (!valida) { mostrarPortao(); return; }
  papel = s.papel; nuvem.cred = nuvem.ativo() ? s.cred : null;
  if (papel === 'mestre') entrarMestre();
  else if (Number.isInteger(s.slot) && s.slot >= 0 && s.slot < JOGADORES.length) entrar(s.slot);
  else mostrarSlots();
  if (nuvem.cred) nuvem.token().then(() => nuvem.marcar(true)).catch(tratarErroNuvem);
}
iniciar();
