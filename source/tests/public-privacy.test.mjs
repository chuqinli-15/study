import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runPublicPrivacyRedGreen } from '../scripts/privacy-redgreen.mjs';
import { renderPublicSite } from '../scripts/public/render.mjs';
import { findPublicLeaks } from '../scripts/verify-public.mjs';

test('public privacy verifier detects injected markers, private attributes, secrets and vault paths', () => {
  const fakeSecret = `sk-${'abcdefghijklmnopqrstuvwxyz123456'}`;
  const leaks = findPublicLeaks(`PRIVACY_TEST_DO_NOT_PUBLISH data-visibility="private" ${fakeSecret} 10-AI产品经理学习/内部.md`);
  assert.ok(leaks.includes('隐私测试标记'));
  assert.ok(leaks.includes('private 标记'));
  assert.ok(leaks.includes('API 密钥格式'));
  assert.ok(leaks.includes('本地知识库路径'));
});

test('public privacy verifier accepts ordinary approved copy', () => {
  assert.deepEqual(findPublicLeaks('把真实问题，做成能落地、可验收的 AI 产品。'), []);
});

test('public privacy red-green rejects an injected leak and restores a valid output', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'public-redgreen-'));
  await renderPublicSite({
    profile: { siteLabel: '公开档案', intro: '公开介绍', updatedAt: '2026-08-17', experience: [], about: [], methodIntro: '方法', principles: [] },
    now: { title: '现在', updatedAt: '2026-08-17', items: [] }, projects: [], articles: [],
  }, root);
  const result = await runPublicPrivacyRedGreen(root);
  assert.equal(result.redRejected, true);
  assert.equal(result.greenRestored, true);
  await rm(root, { recursive: true, force: true });
});
