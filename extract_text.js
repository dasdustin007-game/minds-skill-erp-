const fs = require('node:fs');

function extractTextFromHtml(html) {
  // Strip block elements that shouldn't be included as text
  const clean = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Strip tags using a deterministic character scan to avoid any regex backtracking
  let text = '';
  let inTag = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '<') {
      inTag = true;
      text += '\n';
    } else if (ch === '>') {
      inTag = false;
    } else if (!inTag) {
      text += ch;
    }
  }

  // Filter and deduplicate lines
  const lines = text
    .split('\n')
    .map(s => s.trim())
    .filter(s => s.length > 0 && s !== '&nbsp;' && s !== '&amp;' && s !== 'Menu');

  return lines;
}

if (fs.existsSync('aimastersuresh_com.html')) {
  const html = fs.readFileSync('aimastersuresh_com.html', 'utf8');
  const uniqueText = extractTextFromHtml(html);

  fs.writeFileSync('all_text_dump.txt', uniqueText.join('\n'));
  console.log('Saved all_text_dump.txt with lines:', uniqueText.length);
} else {
  console.log('aimastersuresh_com.html does not exist.');
}
