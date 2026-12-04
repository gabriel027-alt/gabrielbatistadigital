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

  // Funil: indicador de rolagem lateral (só aparece quando o quadro não cabe na tela).
  document.querySelectorAll('[data-quadro]').forEach((envolto) => {
    const quadro = envolto.querySelector('.quadro');
    const controles = envolto.querySelector('[data-quadro-controles]');
    const status = envolto.querySelector('[data-quadro-status]');
    const [voltar, avancar] = envolto.querySelectorAll('[data-quadro-ir]');
    const colunas = [...quadro.querySelectorAll(':scope > .coluna')];
    const atualizar = () => {
      const transborda = quadro.scrollWidth > quadro.clientWidth + 1;
      controles.hidden = !transborda;
      const esquerda = transborda && quadro.scrollLeft > 2;
      const direita = transborda && quadro.scrollLeft + quadro.clientWidth < quadro.scrollWidth - 2;
      envolto.classList.toggle('tem-esquerda', esquerda);
      envolto.classList.toggle('tem-direita', direita);
      voltar.disabled = !esquerda;
      avancar.disabled = !direita;
      const caixa = quadro.getBoundingClientRect();
      const visiveis = colunas.filter((c) => { const r = c.getBoundingClientRect(); return r.left >= caixa.left - 2 && r.right <= caixa.right + 2; });
      const primeira = colunas.indexOf(visiveis[0]) + 1;
      status.textContent = transborda && visiveis.length
        ? `${visiveis.length} de ${colunas.length} colunas visíveis (${primeira} a ${primeira + visiveis.length - 1})`
        : '';
      envolto.dataset.transborda = transborda ? 'sim' : 'nao';
    };
    const passo = () => (colunas[0]?.getBoundingClientRect().width || 240) + 12;
    voltar.addEventListener('click', () => { quadro.scrollLeft -= passo(); });
    avancar.addEventListener('click', () => { quadro.scrollLeft += passo(); });
    quadro.addEventListener('scroll', () => window.requestAnimationFrame(atualizar), { passive: true });
    window.addEventListener('resize', atualizar);
    colunas.forEach((c) => c.addEventListener('toggle', atualizar));
    atualizar();
  });

  // Buscar: ao trocar o país, Brasil marca o Instagram (quem não tem site primeiro) e EUA marca a Expertise.
  const pais = document.getElementById('pais');
  if (pais) {
    pais.addEventListener('change', () => {
      document.querySelectorAll('[data-padrao-br]').forEach((c) => { c.checked = pais.value === 'BR'; });
      document.querySelectorAll('[data-padrao-us]').forEach((c) => { c.checked = pais.value === 'US'; });
    });
  }

  // Print do elogio: colar (Ctrl+V) ou escolher arquivo; reduz para até 1100 px de largura e envia como PNG.
  document.querySelectorAll('[data-colar-print]').forEach((zona) => {
    const form = zona.closest('form');
    const campo = form.querySelector('[data-campo-print]');
    const previa = zona.querySelector('[data-previa-print]');
    const usar = (arquivo) => {
      if (!arquivo || !arquivo.type.startsWith('image/')) return;
      const img = new Image();
      const leitor = new FileReader();
      leitor.onload = () => { img.src = leitor.result; }; // data: (o CSP não libera blob:)
      img.onload = () => {
        const escala = Math.min(1, 1100 / img.naturalWidth);
        const tela = document.createElement('canvas');
        tela.width = Math.round(img.naturalWidth * escala);
        tela.height = Math.round(img.naturalHeight * escala);
        tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
        campo.value = tela.toDataURL('image/png');
        previa.src = campo.value;
        previa.hidden = false;
        zona.dataset.temPrint = 'sim';
      };
      leitor.readAsDataURL(arquivo);
    };
    zona.addEventListener('paste', (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); usar(item.getAsFile()); }
    });
    zona.addEventListener('click', () => zona.focus());
    zona.querySelector('[data-arquivo-print]')?.addEventListener('change', (e) => usar(e.target.files[0]));
  });
  // Até 3 opções de elogio marcadas.
  document.querySelectorAll('.opcoes-elogio').forEach((grupo) => {
    grupo.addEventListener('change', () => {
      const caixas = [...grupo.querySelectorAll('input[type=checkbox]')];
      const n = caixas.filter((c) => c.checked).length;
      caixas.forEach((c) => { c.disabled = !c.checked && n >= 3; });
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
