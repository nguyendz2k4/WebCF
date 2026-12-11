const { parseDocument, DomUtils } = require('htmlparser2');
const origin = 'https://coffeenowservices.vn';
const normalized = value => new URL(value, origin).href;

function auditStructure(html, route) {
  const doc = parseDocument(html);
  const issues = [];
  const check = (condition, message) => { if (!condition) issues.push(message); };
  const nodes = predicate => DomUtils.findAll(predicate, doc.children);
  const headings = nodes(node => /^h[1-6]$/.test(node.name || '')).map(node => ({ level: Number(node.name[1]), text: DomUtils.textContent(node).trim() }));
  check(headings.filter(item => item.level === 1).length === 1, 'Expected one H1');
  let previous = 0;
  for (const heading of headings) {
    check(!!heading.text, 'Empty heading');
    check(heading.level <= previous + 1, `Heading jumps H${previous} to H${heading.level}: ${heading.text}`);
    previous = heading.level;
  }
  const schemas = nodes(node => node.name === 'script' && node.attribs.type === 'application/ld+json').flatMap(node => {
    try {
      const value = JSON.parse(DomUtils.textContent(node));
      check(value['@context'] === 'https://schema.org', 'Unexpected schema context');
      return value['@graph'] || [value];
    } catch { issues.push('Invalid JSON-LD'); return []; }
  });
  const types = schemas.map(item => item['@type']);
  const expected = route === '/' ? 'WebSite' : /^\/products\//.test(route) ? 'Product' : /^\/news\/(?!category\/)/.test(route) ? 'Article'
    : route === '/contact' ? 'ContactPage' : /^\/(products|news|danh-muc|thuong-hieu)(\/|$)/.test(route) ? 'CollectionPage' : 'WebPage';
  check(types.includes(expected), `Missing ${expected} schema`);
  const breadcrumb = schemas.find(item => item['@type'] === 'BreadcrumbList');
  if (route !== '/') {
    check(!!breadcrumb, 'Missing breadcrumb schema');
    const nav = nodes(node => node.name === 'nav' && node.attribs['aria-label'] === 'Breadcrumb')[0];
    check(!!nav, 'Missing visible breadcrumb');
    if (breadcrumb) {
      const items = breadcrumb.itemListElement || [];
      check(items.length >= 2, 'Breadcrumb hierarchy is empty');
      items.forEach((item, index) => {
        check(item['@type'] === 'ListItem' && item.position === index + 1 && !!item.name, 'Invalid breadcrumb item/position');
        try { check(new URL(item.item).origin === origin, 'Breadcrumb URL must use canonical origin'); } catch { issues.push('Invalid breadcrumb URL'); }
      });
      if (nav) {
        const links = DomUtils.findAll(node => node.name === 'a', nav.children);
        check(links.length === items.length - 1, 'Visible breadcrumb hierarchy differs from schema');
        links.forEach((link, index) => check(normalized(link.attribs.href) === normalized(items[index]?.item || '/missing'), 'Breadcrumb link does not match schema'));
        check(!!DomUtils.findOne(node => node.attribs?.['aria-current'] === 'page', nav.children, true), 'Missing current breadcrumb marker');
      }
    }
  }
  for (const item of schemas) {
    if (item['@type'] === 'Product') {
      check(!!item.name && !!item.description && item.brand?.['@type'] === 'Brand' && !!item.brand.name, 'Incomplete product identity');
      check(Array.isArray(item.image) && item.image.length > 0 && item.image.every(url => /^https:\/\//.test(url)), 'Invalid product image URLs');
      check(!item.offers, 'Inquiry-only product must not advertise checkout offers');
      if (item.aggregateRating) check(item.aggregateRating.reviewCount > 0 && item.aggregateRating.ratingValue >= 1 && item.aggregateRating.ratingValue <= 5, 'Invalid aggregate rating');
    }
    if (item['@type'] === 'Article') {
      check(!!item.headline && !!item.description && !!item.author?.name && item.author['@type'] === 'Person', 'Incomplete article identity');
      check(Number.isFinite(Date.parse(item.datePublished)), 'Article publication date missing/invalid');
      check(/^https:\/\//.test(item.image) && normalized(item.mainEntityOfPage) === normalized(route), 'Article image/page URL invalid');
    }
  }
  return { route, headings, schemaTypes: types, issues };
}
module.exports = { auditStructure };
