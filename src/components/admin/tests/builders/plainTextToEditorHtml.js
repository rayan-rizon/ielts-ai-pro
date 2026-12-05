const BLOCK_MARKUP = /<(p|div|ul|ol|li|br|h[1-6])[\s/>]/i;

/**
 * Quill reads its value as HTML, so plain-text line breaks (bulk paste, verified
 * bundles) would collapse into one paragraph and be saved that way.
 */
export function plainTextToEditorHtml(text) {
  if (!text || BLOCK_MARKUP.test(text)) return text || '';
  return text
    .split(/\r?\n/)
    .map((line) => `<p>${line.trim() || '<br>'}</p>`)
    .join('');
}
