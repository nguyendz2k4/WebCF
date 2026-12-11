import sanitizeHtml from 'sanitize-html';

export function prepareArticleHtml(value: string, prefix: string) {
  if (!/^[a-z0-9-]+$/.test(prefix)) throw new Error('Invalid heading prefix');
  const headings: { id: string; level: number; html: string }[] = [];
  const html = sanitizeArticleHtml(value).replace(/<h([34])([^>]*)>([\s\S]*?)<\/h\1>/g, (_match, level, attributes, content) => {
    const id = `${prefix}-heading-${headings.length + 1}`;
    headings.push({ id, level: Number(level), html: sanitizeHtml(content, { allowedTags: [], allowedAttributes: {} }) });
    return `<h${level}${attributes} id="${id}">${content}</h${level}>`;
  });
  return { html, headings };
}

// Only explicitly marked rich text enters HTML rendering. Plain legacy paragraphs remain escaped React text.
export function sanitizeArticleHtml(value: string): string {
  return sanitizeHtml(value, {
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'a', 'span', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr'],
    allowedAttributes: { a: ['href', 'title', 'target', 'rel'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'], '*': ['style'] },
    allowedSchemes: ['https', 'http', 'mailto', 'tel'],
    allowProtocolRelative: false,
    allowedStyles: { '*': {
      'color': [/^#[\da-f]{3,8}$/i, /^rgb\(\s*\d{1,3},\s*\d{1,3},\s*\d{1,3}\s*\)$/],
      'background-color': [/^#[\da-f]{3,8}$/i, /^rgb\(\s*\d{1,3},\s*\d{1,3},\s*\d{1,3}\s*\)$/],
      'text-align': [/^(left|right|center|justify)$/],
      'font-family': [/^(Arial|Georgia|Verdana|sans-serif|serif)$/],
      'font-size': [/^(14|16|18|20|24|28|32)px$/],
    } },
    transformTags: { a: (_tag, attributes) => ({ tagName: 'a', attribs: {
      ...attributes, target: attributes.target === '_blank' ? '_blank' : '_self', rel: 'noopener noreferrer',
    } }) },
  });
}
