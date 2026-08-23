const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const inline = value => escape(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');

export function renderMarkdown(source = '') {
  const lines = String(source).replace(/\r/g, '').split('\n');
  let html = '', list = '', quote = '', i = 0;
  const close = () => { if (list) { html += `</${list}>`; list = ''; } if (quote) { html += '</blockquote>'; quote = ''; } };
  while (i < lines.length) {
    const line = lines[i];
    if (/^\|.+\|$/.test(line) && /^\|?[\s:|-]+\|$/.test(lines[i + 1] || '')) {
      close(); const rows = [line, ...lines.slice(i + 2).filter(x => /^\|.+\|$/.test(x))];
      const cells = row => row.split('|').slice(1, -1).map(x => x.trim());
      html += '<div class="table-scroll"><table><thead><tr>' + cells(rows[0]).map(x => `<th>${inline(x)}</th>`).join('') + '</tr></thead><tbody>';
      rows.slice(1).forEach(row => { html += '<tr>' + cells(row).map(x => `<td>${inline(x)}</td>`).join('') + '</tr>'; });
      html += '</tbody></table></div>'; i += rows.length + 1; continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.+)/); if (heading) { close(); const n = Math.min(4, heading[1].length); html += `<h${n}>${inline(heading[2])}</h${n}>`; i++; continue; }
    const item = line.match(/^\s*([-*]|\d+\.)\s+(.+)/); if (item) { const kind = /\d/.test(item[1]) ? 'ol' : 'ul'; if (list !== kind) { close(); list = kind; html += `<${kind}>`; } html += `<li>${inline(item[2])}</li>`; i++; continue; }
    const q = line.match(/^>\s?(.*)/); if (q) { if (list) { html += `</${list}>`; list = ''; } if (!quote) { quote = 'blockquote'; html += '<blockquote>'; } html += `<p>${inline(q[1])}</p>`; i++; continue; }
    close(); if (line.trim()) html += `<p>${inline(line)}</p>`; i++;
  }
  close(); return html;
}
