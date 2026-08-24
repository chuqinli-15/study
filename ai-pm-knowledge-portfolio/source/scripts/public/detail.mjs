import { escape, renderPublicShell } from './shell.mjs';

export function renderPublicDetail(entry, { label, backHref, navigation = {} }) {
  const bodyText = String(entry.body || entry.summary || '').split(/\n{2,}/u).filter(Boolean).map((paragraph) => `<p>${escape(paragraph).replaceAll('\n', '<br>')}</p>`).join('');
  const body = `<main id="main" class="detail-page"><nav><a href="${backHref}">← 返回${escape(label)}列表</a></nav><header><small>${escape(label)} / ${escape(entry.updatedAt || '')}</small><h1>${escape(entry.title)}</h1><p>${escape(entry.summary)}</p><ul>${(entry.tags || []).map((tag) => `<li>${escape(tag)}</li>`).join('')}</ul></header>${entry.cover ? `<figure><img src="/${escape(entry.cover)}" alt="" loading="eager"></figure>` : ''}<article>${bodyText}</article>${entry.link && /^https?:\/\//iu.test(entry.link) ? `<a class="detail-link" href="${escape(entry.link)}" rel="noreferrer">打开经批准的外部链接 ↗</a>` : ''}</main>`;
  return renderPublicShell({ title: `${entry.title}｜蒋嘉敏`, description: entry.summary, body, navigation, pageClass: 'public-detail-view' });
}
