const normalize = (value) => String(value || '').normalize('NFKC').toLocaleLowerCase('zh-CN');

export function searchRecords(records, query) {
  const words = normalize(query).split(/\s+/u).filter(Boolean);
  if (!words.length) return [];
  return records.map((record) => {
    const haystack = normalize(record.text);
    if (!words.every((word) => haystack.includes(word))) return null;
    const title = normalize(record.title);
    const tags = normalize((record.tags || []).join(' '));
    const path = normalize(record.path);
    const score = words.reduce((total, word) => total + (title.includes(word) ? 8 : 0) + (tags.includes(word) ? 4 : 0) + (path.includes(word) ? 2 : 0), 0);
    return { ...record, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'zh-CN')).slice(0, 60);
}

const escapeHtml = (value = '') => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

if (typeof window !== 'undefined') {
  const input = document.querySelector('[data-search-input]');
  const results = document.querySelector('[data-search-results]');
  const count = document.querySelector('[data-search-count]');
  if (input && results) {
    fetch('/assets/search-index.json').then((response) => {
      if (!response.ok) throw new Error(`搜索索引加载失败: HTTP ${response.status}`);
      return response.json();
    }).then((records) => {
      const update = () => {
        const matches = searchRecords(records, input.value);
        count.textContent = input.value.trim() ? `${matches.length} 条结果` : `共 ${records.length} 篇可搜索文档`;
        results.innerHTML = matches.map((item) => `<li><a href="/docs/${item.slug}/"><span>${escapeHtml(item.domainLabel)}</span><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.excerpt)}</p><small>${escapeHtml(item.path)}</small></a></li>`).join('') || (input.value.trim() ? '<li class="search-empty">没有找到匹配文档，请缩短关键词或改搜路径。</li>' : '');
      };
      input.addEventListener('input', update);
      update();
    }).catch((error) => {
      results.innerHTML = `<li class="search-empty">${escapeHtml(error.message)}</li>`;
    });
  }
}
