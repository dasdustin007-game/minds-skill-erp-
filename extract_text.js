const fs = require('node:fs');

if (fs.existsSync('aimastersuresh_com.html')) {
  const html = fs.readFileSync('aimastersuresh_com.html', 'utf8');

  // Strip script, style, svg, comments and HTML tags linearly without catastrophic backtracking
  const clean = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Text dump of readable sections
  const textDump = clean
    .replace(/<[^>]+>/g, '\n')
    .split('\n')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  // Deduplicate consecutive or common noise
  const uniqueText = [];
  for (const t of textDump) {
    if (t === '&nbsp;' || t === '&amp;' || t === 'Menu') continue;
    uniqueText.push(t);
  }

  fs.writeFileSync('all_text_dump.txt', uniqueText.join('\n'));
  console.log('Saved all_text_dump.txt with lines:', uniqueText.length);
} else {
  console.log('aimastersuresh_com.html does not exist.');
}
