/** Sites de teste servidos localmente (sem rede). E-mails em domínio .test. */
const pad = '<p>We are a family business offering residential and commercial cleaning across the region. Our team brings supplies, follows a checklist for every room and leaves your home ready. </p>'.repeat(6);

export const SITES = {
  // Sem viewport, sem formulário, pedido leva a outra página, telefone em texto, desde 1984.
  '/sem-viewport': `<!doctype html><html><head><title>Old Cleaning Co | Raleigh</title></head><body style="width:960px">
    <h1>Welcome to Old Cleaning Co</h1>${pad}
    <p>Serving Raleigh since 1984. Call 919-555-0101.</p>
    <a href="/contact">Get a Quote</a>
    <p>Email: office@old-cleaning.test</p><p>© 2019 Old Cleaning Co</p></body></html>`,
  // Com viewport, mas página mais larga que a tela e menu cortado; botão longe da dobra.
  '/largo': `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wide Maids</title></head><body>
    <nav style="white-space:nowrap;width:760px"><a href="/">Home</a> <a href="/services">Cleaning Services</a> <a href="/reviews">Reviews and testimonials</a> <a href="/about">About our company</a></nav>
    <div style="width:768px"><h1>Wide Maids</h1>${pad}${pad}${pad}${pad}</div>
    <p>We're hiring! Join our team.</p>
    <a href="#form">Request a free estimate</a><form id="form"><input name="a"><textarea name="b"></textarea></form>
    <a href="mailto:hello@wide-maids.test">hello@wide-maids.test</a></body></html>`,
  // Site bom: viewport, botão no topo, telefone clicável.
  '/bom': `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Good Clean</title>
    <style>body{font-size:16px;margin:0;padding:12px}</style></head><body>
    <header><a href="/quote">Get a free quote</a> <a href="tel:9195550199">919-555-0199</a></header>
    <h1>Good Clean</h1>${pad}<form><input name="a"><input name="b"></form>
    <a href="mailto:team@good-clean.test">Email us</a></body></html>`,
  // Problema claro, mas sem e-mail público.
  '/sem-email': `<!doctype html><html><head><title>No Mail Cleaning</title></head><body style="width:960px"><h1>No Mail</h1>${pad}<a href="/contact">Contact us</a></body></html>`,
  // Franquia.
  '/franquia': `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>Brand Maids Raleigh</title></head><body style="width:900px"><h1>Brand Maids</h1>${pad}<p>Each franchise is independently owned and operated.</p><a href="mailto:raleigh@brand.test">mail</a></body></html>`,
  '/contact': '<!doctype html><html><head><title>Contact</title></head><body><p>Write to us.</p></body></html>',
};
