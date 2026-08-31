const normalize = (value) => String(value || '').normalize('NFKC').toLocaleLowerCase('zh-CN');
const filterFields = ['lifecycleStage', 'knowledgeRole', 'maturity', 'libraryKind', 'domain'];
const filterLabels = {
  lifecycleStage: { discover: '发现机会', define: '定义产品', 'ai-solution': '设计 AI 方案', prototype: '原型与构建', validate: '验证与交付', iterate: '运营与迭代' },
  knowledgeRole: { core: '核心知识', supporting: '支撑知识', source: '来源材料' },
  maturity: { concept: '概念阶段', design: '设计阶段', prototype: '原型阶段', validated: '已验证' },
  libraryKind: { 'lifecycle-core': '闭环核心', 'lifecycle-supporting': '闭环支撑', 'source-library': '来源层', 'project-home': '项目首页', library: '资料库' },
};
const filterLabel = (field, value, records) => field === 'domain'
  ? records.find((record) => record.domain === value)?.domainLabel || value
  : filterLabels[field]?.[value] || value;

export function filterSearchRecords(records, filters = {}) {
  const activeFilters = filterFields
    .filter((field) => filters[field])
    .map((field) => [field, String(filters[field])]);
  return records.filter((record) => activeFilters.every(([field, value]) => record[field] === value));
}

export function searchFilterOptions(records, field) {
  if (!filterFields.includes(field)) return [];
  return [...new Set(records.map((record) => record[field]).filter(Boolean))]
    .sort((left, right) => filterLabel(field, left, records).localeCompare(filterLabel(field, right, records), 'zh-CN'))
    .map((value) => ({ value, label: filterLabel(field, value, records) }));
}

export function searchRecords(records, query, filters = {}) {
  const words = normalize(query).split(/\s+/u).filter(Boolean);
  if (!words.length) return [];
  return filterSearchRecords(records, filters).map((record) => {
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
const metadataLabels = (record) => {
  const labels = [];
  if (record.lifecycleStage) labels.push(`阶段：${filterLabels.lifecycleStage[record.lifecycleStage] || record.lifecycleStage}`);
  if (record.knowledgeRole) labels.push(`知识角色：${filterLabels.knowledgeRole[record.knowledgeRole] || record.knowledgeRole}`);
  if (record.maturity) labels.push(`项目成熟度：${filterLabels.maturity[record.maturity] || record.maturity}`);
  if (record.libraryKind === 'source-library') labels.push('来源层');
  if (record.isPublicationCandidate) labels.push('公开候选，尚未批准');
  return labels;
};

if (typeof window !== 'undefined') {
  const input = document.querySelector('[data-search-input]');
  const results = document.querySelector('[data-search-results]');
  const count = document.querySelector('[data-search-count]');
  const filterControls = [...document.querySelectorAll('[data-search-filter]')];
  if (input && results) {
    fetch('/assets/search-index.json').then((response) => {
      if (!response.ok) throw new Error(`搜索索引加载失败: HTTP ${response.status}`);
      return response.json();
    }).then((records) => {
      for (const control of filterControls) {
        const field = control.dataset.searchFilter;
        const options = searchFilterOptions(records, field);
        if (!options.length) {
          control.closest('label').hidden = true;
          continue;
        }
        for (const option of options) control.add(new Option(option.label, option.value));
      }
      const update = () => {
        const filters = Object.fromEntries(filterControls.map((control) => [control.dataset.searchFilter, control.value]).filter(([, value]) => value));
        const matches = searchRecords(records, input.value, filters);
        count.textContent = input.value.trim() ? `${matches.length} 条结果` : `共 ${records.length} 篇可搜索文档`;
        results.innerHTML = matches.map((item) => {
          const metadata = metadataLabels(item);
          return `<li><a href="/docs/${item.slug}/"><span>${escapeHtml(item.domainLabel)}</span><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.excerpt)}</p>${metadata.length ? `<small>${escapeHtml(metadata.join(' · '))}</small>` : ''}<small>${escapeHtml(item.path)}</small></a></li>`;
        }).join('') || (input.value.trim() ? '<li class="search-empty">没有找到匹配文档，请缩短关键词或改搜路径。</li>' : '');
      };
      input.addEventListener('input', update);
      filterControls.forEach((control) => control.addEventListener('change', update));
      update();
    }).catch((error) => {
      results.innerHTML = `<li class="search-empty">${escapeHtml(error.message)}</li>`;
    });
  }
}
