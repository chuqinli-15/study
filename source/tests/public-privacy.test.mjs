import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runPublicPrivacyRedGreen } from '../scripts/privacy-redgreen.mjs';
import { renderPublicSite } from '../scripts/public/render.mjs';
import { findPublicLeaks, verifyPublicOutput } from '../scripts/verify-public.mjs';

const currentVaultRoots = [
  '00-工作台与导航', '10-AI产品经理知识', '20-项目实践与证据', '30-行业与商业', '40-职业与表达',
  '50-公开候选内容', '60-工具与技能实践', '99-系统与归档', 'AI产品经理课程',
];
const legacyVaultRoots = [
  '00-主页与导航', '10-AI产品经理学习', '20-产品项目与作品集', '30-AI行业研究', '40-职业发展',
  '50-公开主页', '60-AI第二大脑', '80-工具与通识',
];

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

test('public privacy verifier rejects every current and legacy vault root path', () => {
  for (const root of [...currentVaultRoots, ...legacyVaultRoots]) {
    assert.ok(findPublicLeaks(`E:\\20260713_OPC\\AI学习\\${root}\\内部.md`).includes('本地知识库路径'), root);
  }
});

test('public output verification rejects every current vault root injected into a route', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'public-vault-path-'));
  try {
    await renderPublicSite({
      profile: { siteLabel: '公开档案', intro: '公开介绍', updatedAt: '2026-08-17', experience: [], about: [], methodIntro: '方法', principles: [] },
      now: { title: '现在', updatedAt: '2026-08-17', items: [] }, projects: [], articles: [],
    }, root);
    for (const vaultRoot of currentVaultRoots) {
      await writeFile(path.join(root, 'about', 'index.html'), `<main id="main">E:\\20260713_OPC\\AI学习\\${vaultRoot}\\内部.md</main>`, 'utf8');
      const result = await verifyPublicOutput(root);
      assert.ok(result.failures.some((failure) => failure.endsWith(': 本地知识库路径')), vaultRoot);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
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
