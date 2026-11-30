// Interações pequenas. Tudo funciona sem JavaScript; isto só acelera.
(() => {
  // Atalhos visíveis na barra de ação: A (aprovar), E (editar), D (descartar).
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const alvo = e.target;
    if (alvo.closest('input, textarea, select, [contenteditable]')) return;
    const botao = document.querySelector(`[data-atalho="${e.key.toLowerCase()}"]`);
    if (botao && !botao.disabled) {
      e.preventDefault();
      botao.click();
    }
  });

  // Confirmações de ações que não se desfazem.
  document.addEventListener('submit', (e) => {
    const msg = e.target.getAttribute('data-confirmar');
    if (msg && !window.confirm(msg)) e.preventDefault();
  });

  // Contagem regressiva da fila "enviando em breve".
  const formatar = (ms) => {
    if (ms <= 0) return 'agora';
    const m = Math.floor(ms / 60000);
    const h = Math.floor(m / 60);
    if (h >= 24) return `em ${Math.floor(h / 24)} d ${h % 24} h`;
    if (h >= 1) return `em ${h} h ${m % 60} min`;
    return `em ${m} min ${Math.floor((ms % 60000) / 1000)} s`;
  };
  const contar = () => {
    document.querySelectorAll('[data-ate]').forEach((el) => {
      el.textContent = formatar(Date.parse(el.getAttribute('data-ate')) - Date.now());
    });
  };
  contar();
  setInterval(contar, 1000);

  // Copiar texto para colar no Gmail.
  document.querySelectorAll('[data-copiar]').forEach((b) => {
    b.addEventListener('click', async () => {
      const origem = document.getElementById(b.getAttribute('data-copiar'));
      try {
        await navigator.clipboard.writeText(origem.value ?? origem.textContent);
        const antes = b.textContent;
        b.textContent = 'Copiado';
        setTimeout(() => { b.textContent = antes; }, 1500);
      } catch {
        origem.focus();
      }
    });
  });

  // Progresso da busca/análise.
  const painel = document.querySelector('[data-job]');
  if (painel) {
    const id = painel.getAttribute('data-job');
    const texto = painel.querySelector('[data-texto]');
    const barra = painel.querySelector('[data-barra]');
    const passo = async () => {
      try {
        const r = await fetch(`/api/job/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } });
        if (!r.ok) return;
        const j = await r.json();
        texto.textContent = j.texto + (j.total ? ` (${j.atual}/${j.total})` : '');
        if (barra && j.total) barra.style.width = `${Math.round((j.atual / j.total) * 100)}%`;
        if (j.etapa === 'fim' && j.buscaId) { window.location.href = `/buscar?busca=${encodeURIComponent(j.buscaId)}`; return; }
        if (j.etapa === 'erro') return;
      } catch { /* tenta de novo */ }
      setTimeout(passo, 1500);
    };
    passo();
  }
})();
