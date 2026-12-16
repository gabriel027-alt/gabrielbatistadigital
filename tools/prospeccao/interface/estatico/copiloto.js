// Copiloto da conversa: busca, no navegador, as falas que servem para o que a pessoa disse (mesma conta de
// nucleo/conversa.js) e, na ferramenta, pede 3 opções à IA. Também roda na folha do celular, sem servidor.
(() => {
  const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const VAZIAS = new Set(['para', 'pra', 'com', 'que', 'uma', 'por', 'ela', 'ele', 'voce', 'isso', 'esse', 'essa', 'mais', 'aqui', 'nao', 'sim', 'tem', 'dos', 'das', 'mas', 'como', 'qual', 'quem']);
  const tokens = (s) => normalizar(s).split(' ').filter((t) => t.length > 2 && !VAZIAS.has(t));
  const pontuar = (texto, el, etapa) => {
    const t = ` ${normalizar(texto)} `;
    if (!t.trim()) return 0;
    let p = 0;
    for (const n of (el.getAttribute('data-palavras') || '').split('|')) if (n && t.includes(` ${n} `)) p += 2 + n.split(' ').length;
    const ts = new Set(tokens(texto));
    for (const w of tokens(el.getAttribute('data-chave'))) if (ts.has(w)) p += 0.5;
    if (p > 0 && etapa && el.getAttribute('data-etapa') === etapa) p += 1;
    return p;
  };

  document.querySelectorAll('[data-copiloto]').forEach((caixa) => {
    const disse = caixa.querySelector('[data-copiloto-disse]');
    const etapa = caixa.querySelector('[data-copiloto-etapa]');
    const lista = caixa.querySelector('[data-copiloto-lista]');
    const res = caixa.querySelector('[data-copiloto-resultados]');
    const momentos = [...caixa.querySelectorAll('.momento')];
    const buscar = () => {
      const texto = disse.value;
      const melhores = momentos.map((el) => ({ el, p: pontuar(texto, el, etapa?.value) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 5);
      lista.replaceChildren(...melhores.map((x) => {
        const c = x.el.cloneNode(true);
        c.querySelectorAll('form').forEach((f) => f.remove());
        return c;
      }));
      if (!melhores.length && texto.trim().length > 3) {
        const p = document.createElement('p');
        p.className = 'suave';
        p.textContent = 'Nada parecido ainda. Diga: "Boa pergunta, quero te responder certo: posso te mandar por escrito ainda hoje?" e peça à IA (ou ao Claude no chat).';
        lista.replaceChildren(p);
      }
      res.hidden = !texto.trim();
    };
    disse?.addEventListener('input', buscar);
    etapa?.addEventListener('change', buscar);

    const botao = caixa.querySelector('[data-copiloto-ia]');
    if (!botao) return;
    const status = caixa.querySelector('[data-copiloto-status]');
    const saida = caixa.querySelector('[data-copiloto-saida]');
    const texto = caixa.querySelector('[data-copiloto-texto]');
    botao.addEventListener('click', async () => {
      if (!disse.value.trim()) { status.textContent = 'Escreva primeiro o que a pessoa disse.'; disse.focus(); return; }
      const form = caixa.querySelector('form');
      const corpo = new URLSearchParams({
        _csrf: form.querySelector('[name=_csrf]').value, lead: caixa.getAttribute('data-copiloto'), etapa: etapa.value,
        disse: disse.value, contexto: caixa.querySelector('[data-copiloto-contexto]')?.value || '',
      });
      botao.disabled = true;
      status.textContent = 'Pensando… (uns 10 a 30 segundos)';
      try {
        const r = await fetch('/api/copiloto', { method: 'POST', body: corpo, headers: { Accept: 'application/json' } });
        const j = await r.json();
        if (!r.ok) { status.textContent = j.erro || 'A IA não respondeu.'; return; }
        texto.textContent = j.texto;
        saida.hidden = false;
        status.textContent = '';
      } catch { status.textContent = 'Sem conexão com a ferramenta.'; } finally { botao.disabled = false; }
    });
  });
})();
