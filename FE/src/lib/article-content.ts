export type ArticleSection = {
  heading?: string;
  body: string[];
  bodyFormat?: 'html';
  pullQuote?: string;
  keyPoints?: string[];
  image?: { url: string; caption: string; alt?: string; title?: string };
  videoUrl?: string;
  [key: string]: unknown;
};

export function escapeArticleText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function sectionEditorHtml(section: ArticleSection): string {
  return section.bodyFormat === 'html' ? section.body.join('') : section.body.map(text => `<p>${escapeArticleText(text)}</p>`).join('');
}

export function youtubeEmbedUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1)
      : ['youtube.com', 'www.youtube.com'].includes(url.hostname) && url.pathname === '/watch' ? url.searchParams.get('v')
      : url.hostname === 'www.youtube-nocookie.com' && url.pathname.startsWith('/embed/') ? url.pathname.slice(7) : null;
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch { return null; }
}
