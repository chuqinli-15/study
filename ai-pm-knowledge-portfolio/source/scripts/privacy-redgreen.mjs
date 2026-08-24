import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { outputs } from '../config/site.config.mjs';
import { verifyPublicOutput } from './verify-public.mjs';

export async function runPublicPrivacyRedGreen(root) {
  const greenBefore = await verifyPublicOutput(root);
  if (greenBefore.failures.length) throw new Error(`隐私红绿测试的初始公开站无效:\n${greenBefore.failures.join('\n')}`);
  const homePath = path.join(root, 'index.html');
  const original = await readFile(homePath, 'utf8');
  const injected = original.replace('</main>', '<article data-visibility="private" data-status="draft">PRIVACY_TEST_DO_NOT_PUBLISH</article></main>');
  if (injected === original) throw new Error('公开首页缺少隐私测试注入点');
  let red;
  try {
    await writeFile(homePath, injected, 'utf8');
    red = await verifyPublicOutput(root);
  } finally {
    await writeFile(homePath, original, 'utf8');
  }
  const greenAfter = await verifyPublicOutput(root);
  const redRejected = red.failures.some((failure) => failure.includes('隐私测试标记'))
    && red.failures.some((failure) => failure.includes('private 标记'));
  const greenRestored = greenAfter.failures.length === 0;
  if (!redRejected || !greenRestored) throw new Error(`隐私红绿测试失败: red=${redRejected} green=${greenRestored}`);
  return { redRejected, greenRestored, redFailures: red.failures };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = await runPublicPrivacyRedGreen(outputs.public);
  const report = [
    'PUBLIC_PRIVACY_RED_GREEN',
    `RED rejected=${result.redRejected}`,
    ...result.redFailures.map((failure) => `- ${failure}`),
    `GREEN restored=${result.greenRestored}`,
    '',
  ].join('\n');
  await mkdir(outputs.reports, { recursive: true });
  await writeFile(path.join(outputs.reports, 'privacy-red-green.txt'), report, 'utf8');
  console.log(report.trim());
}
