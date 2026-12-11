const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeArticleHtml, prepareArticleHtml } = require('../src/lib/article-html.ts');
const { sectionEditorHtml, youtubeEmbedUrl } = require('../src/lib/article-content.ts');

test('Legacy text stays text; only explicitly marked rich bodies are HTML', () => {
  assert.equal(sectionEditorHtml({ body: ['<strong>literal</strong>', 'A & B'] }), '<p>&lt;strong&gt;literal&lt;/strong&gt;</p><p>A &amp; B</p>');
  assert.equal(sectionEditorHtml({ body: ['<p>rich</p>'], bodyFormat: 'html' }), '<p>rich</p>');
});
test('Article HTML preserves editorial formatting and removes executable payloads', () => {
  const html = sanitizeArticleHtml('<h1>Injected title</h1><h3 id="bad">Title</h3><p style="font-size:18px;color:#123456;position:fixed;background-image:url(https://evil.invalid)"><strong>A</strong><u>B</u></p><table><tr><td colspan="2">Cell</td></tr></table><a href="javascript:alert(1)" onclick="alert(1)" target="_blank">bad</a><script>alert(1)</script><iframe src="https://evil.invalid"></iframe><img src=x onerror=alert(1)>');
  for (const unsafe of ['<h1', 'id="bad"', 'javascript:', 'onclick', '<script', '<iframe', '<img', 'position:', 'background-image']) assert.ok(!html.includes(unsafe), unsafe);
  for (const safe of ['<h3>Title</h3>', '<strong>A</strong>', '<u>B</u>', 'colspan="2"', 'font-size:18px', 'noopener noreferrer']) assert.ok(html.includes(safe), safe);
});
test('Rich heading anchors are unique, safe and match table-of-contents labels', () => {
  const result = prepareArticleHtml('<h3>A &amp; B</h3><h4><em>Details</em></h4><h3>A &amp; B</h3>', 'section-2');
  assert.deepEqual(result.headings.map(x => x.id), ['section-2-heading-1', 'section-2-heading-2', 'section-2-heading-3']);
  assert.equal(result.headings[0].html, 'A &amp; B');
  assert.equal(result.headings[1].html, 'Details');
  for (const heading of result.headings) assert.ok(result.html.includes(`id="${heading.id}"`));
  assert.throws(() => prepareArticleHtml('<h3>x</h3>', '" onclick="bad'));
});
test('Videos accept only supported YouTube URLs and never arbitrary frame origins', () => {
  const expected = 'https://www.youtube-nocookie.com/embed/Abcdef123_4';
  assert.equal(youtubeEmbedUrl('https://youtu.be/Abcdef123_4'), expected);
  assert.equal(youtubeEmbedUrl('https://www.youtube.com/watch?v=Abcdef123_4&t=1'), expected);
  for (const url of ['javascript:alert(1)', 'https://youtube.com.evil.invalid/watch?v=Abcdef123_4', 'https://evil.invalid/embed/Abcdef123_4', 'https://user@youtube.com/watch?v=Abcdef123_4']) assert.equal(youtubeEmbedUrl(url), null);
});
