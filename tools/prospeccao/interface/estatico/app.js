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
    const status = form.querySelector('[data-status-elogio]');
    const reduzir = (img, largura, tipo = 'image/png') => {
      const escala = Math.min(1, largura / img.naturalWidth);
      const tela = document.createElement('canvas');
      tela.width = Math.round(img.naturalWidth * escala);
      tela.height = Math.round(img.naturalHeight * escala);
      tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      return tela.toDataURL(tipo, 0.92);
    };
    // Lê o print (OCR do Windows, no servidor) e marca as opções que o texto sustenta; o Gabriel confere e salva.
    const sugerir = async (img) => {
      const leadId = zona.getAttribute('data-sugerir-elogio');
      if (!leadId || !status) return;
      status.textContent = 'Lendo o print com o OCR do Windows…';
      let print = reduzir(img, 2600);
      if (print.length > 5_000_000) print = reduzir(img, 2600, 'image/jpeg');
      const corpo = new URLSearchParams({ _csrf: form.querySelector('[name=_csrf]').value, lead: leadId, print });
      try {
        const r = await fetch('/api/sugerir-elogio', { method: 'POST', body: corpo, headers: { Accept: 'application/json' } });
        const j = await r.json();
        if (!r.ok) { status.textContent = j.erro || 'Não consegui ler o print.'; return; }
        if (!j.sugestoes.length) {
          status.textContent = j.lido ? 'Li o print, mas o texto não sustenta nenhuma opção. Marque o que você viu.' : 'O OCR não achou texto no print. Marque o que você viu.';
          return;
        }
        const marcadas = form.querySelectorAll('[name=opcoes]:checked').length;
        let vagas = Math.max(0, 3 - marcadas);
        for (const s of j.sugestoes) {
          const caixa = form.querySelector(`[name=opcoes][value="${s.chave}"]`);
          if (!caixa || caixa.checked || !vagas) continue;
          caixa.checked = true;
          caixa.closest('label')?.classList.add('preenchido-agora');
          vagas -= 1;
        }
        status.textContent = 'Sugeri pelo print (confira antes de salvar):';
        const ul = document.createElement('ul');
        j.sugestoes.forEach((s) => { const li = document.createElement('li'); li.textContent = `${s.rotulo}: ${s.motivo}`; ul.append(li); });
        status.append(ul);
      } catch {
        status.textContent = 'Não consegui falar com a ferramenta. O servidor está ligado?';
      }
    };
    const usar = (arquivo) => {
      if (!arquivo || !arquivo.type.startsWith('image/')) return;
      const img = new Image();
      const leitor = new FileReader();
      leitor.onload = () => { img.src = leitor.result; }; // data: (o CSP não libera blob:)
      img.onload = () => {
        campo.value = reduzir(img, 1100, zona.dataset.tipo === 'jpeg' ? 'image/jpeg' : 'image/png');
        previa.src = campo.value;
        previa.hidden = false;
        zona.dataset.temPrint = 'sim';
        sugerir(img);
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
  // Biblioteca de Anúncios: a página inteira colada vira linhas prontas no campo de anúncios (nada é aberto no Meta).
  document.querySelectorAll('[data-ler-biblioteca]').forEach((caixa) => {
    const zona = caixa.querySelector('[data-zona-biblioteca]');
    const status = caixa.querySelector('[data-status-biblioteca]');
    const form = caixa.closest('form');
    const campo = form.querySelector('[name="anuncios"]');
    zona.addEventListener('paste', async (e) => {
      const texto = e.clipboardData?.getData('text') || '';
      if (!texto.trim()) return;
      e.preventDefault();
      status.textContent = 'Lendo os anúncios…';
      const corpo = new URLSearchParams({ _csrf: form.querySelector('[name=_csrf]').value, texto });
      try {
        const r = await fetch('/api/ler-biblioteca', { method: 'POST', body: corpo, headers: { Accept: 'application/json' } });
        const j = await r.json();
        if (!r.ok) { status.textContent = j.erro || 'Não consegui ler.'; return; }
        const existentes = new Set(campo.value.split('\n').map((l) => l.trim()).filter(Boolean));
        const novas = [...j.linhas, ...j.pendentes.map((p) => p.linha)].filter((l) => !existentes.has(l));
        campo.value = [...existentes, ...novas].join('\n');
        campo.classList.add('preenchido-agora');
        status.textContent = `${j.anuncios} anúncios lidos, de ${j.paginas} páginas: ${j.linhas.length} prontas${j.pendentes.length ? `, ${j.pendentes.length} com "?" para completar` : ''}.`;
        if (j.pendentes.length) {
          const ul = document.createElement('ul');
          j.pendentes.forEach((p) => { const li = document.createElement('li'); li.textContent = `${p.pagina}: ${p.falta}`; ul.append(li); });
          status.append(ul);
        }
        zona.value = '';
      } catch { status.textContent = 'Não consegui falar com a ferramenta.'; }
    });
  });
  // Instagram: colar o texto ou o print do perfil; o servidor lê (texto ou OCR do Windows) e os campos são preenchidos para conferir.
  document.querySelectorAll('[data-ler-perfil]').forEach((caixa) => {
    const leadId = caixa.getAttribute('data-ler-perfil');
    const form = document.querySelector('[data-form-instagram]');
    const zona = caixa.querySelector('[data-zona-perfil]');
    const status = caixa.querySelector('[data-status-perfil]');
    const lido = caixa.querySelector('[data-lido-perfil]');
    const NOMES = { seguidores: 'seguidores', publicacoes: 'publicações',linkBio: 'link da bio', bioTexto: 'bio', bioTemAgendar: 'chamada para agendar', whatsappNumero: 'WhatsApp', ultimaPublicacao: 'último post' };
    const mostrar = (texto, itens = []) => {
      status.textContent = texto;
      if (itens.length) {
        const ul = document.createElement('ul');
        itens.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
        status.append(ul);
      }
    };
    const enviar = async (dados) => {
      mostrar(dados.print ? 'Lendo o print com o OCR do Windows…' : 'Lendo o texto…');
      const corpo = new URLSearchParams({ _csrf: form.querySelector('[name=_csrf]').value, lead: leadId, ...dados });
      try {
        const r = await fetch('/api/ler-perfil', { method: 'POST', body: corpo, headers: { Accept: 'application/json' } });
        const j = await r.json();
        if (!r.ok) return mostrar(j.erro || 'Não consegui ler.');
        const preenchidos = [];
        for (const [nome, valor] of Object.entries(j.campos)) {
          const campo = form.querySelector(`[name="${nome}"]`);
          if (!campo || valor === '') continue;
          // Data do post e bio colados em partes: o segundo colar não apaga o que o primeiro achou.
          campo.value = valor;
          campo.classList.add('preenchido-agora');
          preenchidos.push(NOMES[nome] || nome);
        }
        mostrar(preenchidos.length ? `Preenchi: ${preenchidos.join(', ')}. Confira e clique em "Salvar conferência e medir".` : 'Não achei nada para preencher.', [...(j.registro ? [`Registro no conselho: ${j.registro}`] : []), ...j.avisos]);
        lido.hidden = false;
        lido.querySelector('pre').textContent = j.texto;
      } catch {
        mostrar('Não consegui falar com a ferramenta. O servidor está ligado?');
      }
    };
    const usarImagem = (arquivo) => {
      if (!arquivo || !arquivo.type.startsWith('image/')) return;
      const leitor = new FileReader();
      leitor.onload = () => {
        const img = new Image();
        img.onload = () => {
          // Tamanho original (o OCR amplia no servidor); se ficar grande demais, vai em JPEG.
          const escala = Math.min(1, 2600 / img.naturalWidth);
          const tela = document.createElement('canvas');
          tela.width = Math.round(img.naturalWidth * escala);
          tela.height = Math.round(img.naturalHeight * escala);
          tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
          let url = tela.toDataURL('image/png');
          if (url.length > 5_000_000) url = tela.toDataURL('image/jpeg', 0.92);
          enviar({ print: url });
        };
        img.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    };
    zona.addEventListener('paste', (e) => {
      const itens = [...(e.clipboardData?.items || [])];
      const imagem = itens.find((i) => i.type.startsWith('image/'));
      e.preventDefault();
      if (imagem) return usarImagem(imagem.getAsFile());
      const texto = e.clipboardData?.getData('text/plain') || '';
      if (texto.trim()) enviar({ texto });
    });
    zona.addEventListener('click', () => zona.focus());
    caixa.querySelector('[data-arquivo-perfil]')?.addEventListener('change', (e) => usarImagem(e.target.files[0]));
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

// Conversas: recarrega sozinha para mostrar mensagem nova, mas nunca enquanto você escreve.
(() => {
  const area = document.querySelector('[data-atualizar]');
  if (!area) return;
  const segundos = Math.max(10, Number(area.getAttribute('data-atualizar')) || 20);
  const lista = document.querySelector('.cx-mensagens');
  if (lista) lista.lastElementChild?.scrollIntoView({ block: 'nearest' });
  setInterval(() => {
    const t = document.querySelector('.cx-responder textarea');
    if (t && (t.value.trim() || document.activeElement === t)) return;
    if (document.hidden) return;
    window.location.reload();
  }, segundos * 1000);
})();
