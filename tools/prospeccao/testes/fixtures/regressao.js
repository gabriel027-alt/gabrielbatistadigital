/**
 * Regressão: réplicas estruturais (sem o conteúdo real) dos sites checados à mão.
 * Charlotte, 30/11/2026: três falsos achados da primeira versão. Raleigh, 29/11/2026: os três e-mails de ouro.
 * `inclui` = achados que precisam aparecer; `exclui` = achados que NÃO podem aparecer.
 */
const texto = '<p style="font-size:16px">We clean homes and offices with a fixed checklist, trained staff and our own supplies. Book online or call us and we confirm your visit the same day.</p>';
const muito = (n) => texto.repeat(n);
const vp = '<meta name="viewport" content="width=device-width, initial-scale=1">';

/** Cabeçalho no padrão do tema Divi: span.mobile_menu_bar abre o menu. */
function menuDivi(itens) {
  return `<!doctype html><html><head>${vp}<title>Chicks Fixture</title><style>body{margin:0;font-family:sans-serif;font-size:16px}
    #m{display:none;padding:10px}#m a{display:block;padding:8px}#m.open{display:block}.mobile_menu_bar{display:inline-block;width:32px;height:32px;background:#39f;cursor:pointer}</style></head><body>
    <header style="display:flex;justify-content:space-between;padding:12px"><strong>Chicks Fixture</strong><span class="mobile_menu_bar" onclick="document.getElementById('m').classList.toggle('open')"></span></header>
    <nav id="m">${itens}</nav>
    <div style="height:900px;background:#eef">Photo</div><h1>Cleaning with love and care</h1>
    <a href="https://booking.example.test/book" style="display:inline-block;padding:16px;background:#7ae">Request A Quote</a>
    ${texto.repeat(20)}<p>980-555-0590 info@chicks-fixture.test</p></body></html>`;
}

export const REGRESSAO = [
  {
    caminho: '/charlotte-angel',
    nota: 'Botão "BOOK NOW" (caixa alta por CSS) na primeira tela, que só fica visível depois de uma animação de entrada.',
    html: `<!doctype html><html><head>${vp}<title>🥇 House Cleaning Services On Demand | Angel Fixture ®</title>
      <meta property="og:site_name" content="House Cleaning And Maid Services on Demand | Angel Fixture">
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Angel Fixture"}</script>
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Angel Fixture","aggregateRating":{"@type":"AggregateRating","ratingValue":4.7,"reviewCount":1037}}</script>
      <style>body{margin:0;font-family:sans-serif}header{position:sticky;top:0;background:#fff;padding:10px;display:flex;justify-content:space-between}
      .anim{opacity:0;transition:opacity .3s}.anim.on{opacity:1}.btn{text-transform:uppercase;display:inline-block;padding:14px 20px;background:#c00;color:#fff}</style></head><body>
      <header><img alt="Angel Fixture logo" width="120" height="40" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><button aria-label="Open menu" aria-expanded="false">≡</button></header>
      <section style="padding:20px"><h1>House cleaning on demand</h1><p style="height:330px">Trusted cleaners near you.</p>
      <div class="anim"><a class="btn" href="/book-now">Book now</a> <a href="tel:4705550182">(470) 555-0182</a></div></section>
      ${muito(30)}<a href="mailto:info@angel-fixture.test">info@angel-fixture.test</a>
      <script>setTimeout(()=>document.querySelector('.anim').classList.add('on'),700)</script></body></html>`,
    inclui: [],
    exclui: ['cta-abaixo-da-dobra', 'sem-cta', 'cta-outra-pagina', 'sem-viewport', 'overflow-horizontal'],
    abordar: false,
    nome: 'Angel Fixture',
    avaliacoesVisiveis: false,
  },
  {
    caminho: '/charlotte-angel-calculadora',
    nota: 'Outra versão do mesmo topo (o site alterna): calculadora de quartos/banheiros na primeira tela, botão só lá embaixo, chat aberto.',
    html: `<!doctype html><html><head>${vp}<title>House Cleaning Services Charlotte, NC | Angel Fixture</title>
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Angel Fixture"}</script>
      <style>body{margin:0;font-family:sans-serif;font-size:16px}.bot{position:fixed;left:25px;right:25px;top:580px;height:100px;background:#fff;padding:12px}
      .chat-widget{position:fixed;right:20px;bottom:40px;width:56px;height:56px;border-radius:50%;background:#6c0}</style></head><body>
      <header style="padding:10px"><img alt="Angel Fixture logo" width="150" height="40" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></header>
      <section style="padding:20px"><h1>House Cleaning Services Charlotte, NC</h1><p style="height:300px">Easy and fast online booking in 60 seconds.</p>
      <iframe id="calc" title="calculadora" style="width:330px;height:300px;border:0"></iframe></section>
      <script>document.getElementById('calc').srcdoc='<p>1 or 2 Bedroom Home</p><input type="range" min="1" max="6" value="2"><p>Bathroom: 1</p><input type="range" min="1" max="5" value="1">'</script>
      ${muito(40)}<a href="/book-now" style="text-transform:uppercase">Book now</a> <a href="tel:4705550182">(470) 555-0182</a>
      <a href="mailto:info@angel-fixture.test">info@angel-fixture.test</a>
      <div class="bot chat-widget-panel">My Cleaning Bot: Welcome, how can we help you?</div><div class="chat-widget"></div></body></html>`,
    inclui: [],
    exclui: ['cta-abaixo-da-dobra', 'sem-cta', 'cta-outra-pagina'],
    abordar: false,
    nome: 'Angel Fixture',
  },
  {
    caminho: '/charlotte-letsclean',
    nota: 'Script troca o viewport para width=320 no celular; a página fica boa e o pedido está na primeira tela.',
    html: `<!doctype html><html><head>${vp}<title>House Cleaning in Charlotte, NC | Lets Fixture Charlotte</title>
      <script>if(/iPhone|Android/.test(navigator.userAgent)){document.querySelector('meta[name=viewport]').setAttribute('content','width=320, user-scalable=yes')}</script>
      <meta property="og:site_name" content="Lets Fixture Charlotte">
      <style>body{margin:0;padding:10px;font-family:sans-serif;font-size:16px}</style></head><body>
      <header><a href="tel:7045550518">Call (704) 555-0518</a></header>
      <h1>House cleaning in Charlotte</h1><p>Recurring, deep and move-out cleaning.</p>
      <a href="/get-a-quote" style="display:inline-block;padding:14px;background:#06c;color:#fff">Get a Free Quote</a>
      ${muito(25)}<a href="mailto:office@lets-fixture.test">office@lets-fixture.test</a></body></html>`,
    inclui: [],
    exclui: ['sem-viewport', 'overflow-horizontal', 'cta-abaixo-da-dobra', 'cta-outra-pagina', 'texto-pequeno'],
    abordar: false,
    nome: 'Lets Fixture Charlotte',
    tipoViewport: 'largura-fixa',
  },
  {
    caminho: '/charlotte-collective',
    nota: 'Formulário de orçamento (sem <form>) na primeira tela, popup grande e bolha de chat; telefone só em texto; botão de SMS longe.',
    html: `<!doctype html><html><head>${vp}<title>House Cleaning Service Charlotte NC | The Collective Fixture CLT</title>
      <style>body{margin:0;font-family:sans-serif;font-size:16px}.pop{position:fixed;left:30px;right:30px;top:280px;height:330px;background:#fff;border:1px solid #999;display:none;padding:16px}
      .chat-widget{position:fixed;right:12px;bottom:12px;width:60px;height:60px;border-radius:50%;background:#486}</style></head><body>
      <header style="padding:10px"><img alt="Brand Logo" width="200" height="60" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></header>
      <div style="padding:10px;background:#cb9">$20 Off Your First Cleaning</div>
      <h1 style="margin:20px 10px">Premium house cleaning</h1><p style="margin:10px">Enter your info below to unlock your flat-rate quote. Call (980) 555-0127 any time.</p>
      <div class="quote" style="margin:10px"><label>Full Name <input placeholder="Enter your full name" name="full_name"></label><br><label>Email <input type="email" placeholder="your@email.test"></label></div>
      ${muito(20)}<a href="sms:9805550127">TEXT US AT (980) 555-0127 TO BOOK NOW</a>${muito(10)}
      <a href="mailto:support@collective-fixture.test">support@collective-fixture.test</a>
      <div class="pop" id="pop">Hi! Welcome to our page. I'm here to help you build an accurate quote. What's the bedroom and bathroom count for your home?</div>
      <div class="chat-widget" aria-label="chat"></div>
      <script>setTimeout(()=>{document.getElementById('pop').style.display='block'},500)</script></body></html>`,
    inclui: ['sobreposicao', 'sem-telefone-clicavel'],
    exclui: ['cta-abaixo-da-dobra', 'sem-cta', 'cta-outra-pagina', 'sem-viewport'],
    abordar: false,
    nome: 'The Collective Fixture CLT',
    telefoneSms: true,
  },
  {
    caminho: '/charlotte-chicks',
    nota: 'Como Clean Chicks (tema Divi): menu de celular só com "Contact Us"; "Request A Quote" a ~1300 px. Menu de navegação não conta como pedido.',
    html: menuDivi('<a href="/">Home</a><a href="/about">About</a><a href="/contact">Contact Us</a>'),
    inclui: ['cta-abaixo-da-dobra'],
    exclui: ['cta-so-no-menu', 'sem-cta'],
    // Nota 2 (02/12/2026): botão mais abaixo é detalhe; sozinho não qualifica.
    abordar: false,
  },
  {
    caminho: '/charlotte-chicks-menu-quote',
    nota: 'Mesmo site, mas com "Get a Quote" dentro do menu: pedido a um toque, só detalhe.',
    html: menuDivi('<a href="/">Home</a><a href="/quote">Get a Quote</a>'),
    inclui: ['cta-so-no-menu'],
    exclui: ['cta-abaixo-da-dobra', 'sem-cta'],
    abordar: false,
  },
  {
    caminho: '/raleigh-pro',
    nota: 'Como Pro Cleaning Solutions: sem viewport (página de 980 px reduzida), orçamento só na página de contato.',
    html: `<!doctype html><html><head><title>Pro Fixture Cleaning Solutions</title></head><body style="width:960px;font-size:16px">
      <h1>Pro Fixture Cleaning Solutions</h1>${muito(4)}<p>Over 15 years of experience. Call 919-555-2777.</p>
      <p>For a quote please use the <a href="/contact">CONTACT</a> form above.</p>${muito(10)}
      <a href="mailto:office@pro-fixture.test">office@pro-fixture.test</a></body></html>`,
    inclui: ['sem-viewport'],
    exclui: ['overflow-horizontal', 'sobreposicao'],
    abordar: true,
  },
  {
    caminho: '/raleigh-green',
    nota: 'Como Green Alternative: diferencial e "Free Quote" só bem abaixo da primeira tela.',
    html: `<!doctype html><html><head>${vp}<title>Green Fixture Cleaning Services</title><style>body{margin:0;padding:12px;font-family:sans-serif;font-size:16px}</style></head><body>
      <h1>Welcome, we are Green Fixture</h1>${muito(14)}
      <p>Child- and pet-friendly, biodegradable products.</p><a href="/quote">Click here for a Free Quote!</a> <a href="tel:9195554270">(919) 555-4270</a>
      ${muito(6)}<a href="mailto:hello@green-fixture.test">hello@green-fixture.test</a></body></html>`,
    inclui: ['cta-abaixo-da-dobra'],
    exclui: ['sem-viewport', 'overflow-horizontal', 'sem-telefone-clicavel'],
    // Nota 2 (02/12/2026): só detalhe; sozinho não qualifica mais.
    abordar: false,
  },
  {
    caminho: '/clinica-link-quebrado',
    nota: 'Clínica com site bom no celular, mas o botão "Agendar avaliação" leva a uma página que não existe (404).',
    html: `<!doctype html><html><head>${vp}<title>Clínica Fixture Estética</title><style>body{margin:0;padding:12px;font-family:sans-serif;font-size:16px}</style></head><body>
      <h1>Clínica Fixture Estética</h1><a href="/agendar-quebrado">Agendar avaliação</a> <a href="tel:3132220000">(31) 3222-0000</a>${muito(10)}
      <a href="mailto:contato@clinica-fixture.test">contato@clinica-fixture.test</a></body></html>`,
    inclui: ['link-pedido-quebrado'],
    exclui: ['sem-viewport', 'overflow-horizontal', 'cta-abaixo-da-dobra'],
    abordar: true,
  },
  {
    caminho: '/clinica-abandonada',
    nota: 'Rodapé © antigo E página reduzida no celular: site abandonado (dor alta).',
    html: `<!doctype html><html><head><title>Odonto Fixture</title></head><body style="width:960px;font-size:16px">
      <h1>Odonto Fixture</h1>${muito(4)}<a href="/contato">Agende sua consulta</a>${muito(4)}
      <a href="mailto:recepcao@odonto-fixture.test">recepcao@odonto-fixture.test</a><footer>© 2019 Odonto Fixture</footer></body></html>`,
    inclui: ['sem-viewport', 'site-abandonado'],
    exclui: ['copyright-antigo', 'link-pedido-quebrado'],
    abordar: true,
  },
  {
    caminho: '/raleigh-classact',
    nota: 'Como Class-Act: página com 768 px numa tela de 375 px e menu cortado; "Since 1984".',
    html: `<!doctype html><html><head>${vp}<title>Class Fixture Maid Service</title><style>body{margin:0;font-family:sans-serif;font-size:16px}</style></head><body>
      <div style="width:768px"><nav style="white-space:nowrap;font-size:18px"><a href="/">Home</a> | <a href="/about">About Class Fixture</a> | <a href="/cleaning">Cleaning Services</a> | <a href="/reviews">Reviews</a> | <a href="/contact">Contact us</a></nav>
      <h1>Class Fixture Maid Service</h1><p>Serving Raleigh since 1984.</p><a href="/contact">Request an estimate</a>${muito(12)}</div>
      <a href="tel:9195555253">(919) 555-5253</a> <a href="mailto:class@class-fixture.test">class@class-fixture.test</a></body></html>`,
    inclui: ['overflow-horizontal', 'menu-cortado'],
    exclui: ['sem-viewport'],
    abordar: true,
    anoFundacao: 1984,
  },
];
