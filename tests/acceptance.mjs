import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/蒋嘉敏/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out = 'output/playwright';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', error => errors.push(error.message));

const result = kind => ({ kind, content: '# 真实工作流测试文档\n\n## 结论\n\n这是测试返回的正文。', warning: kind === 'risk' ? '涉及订单权限，需要人工确认。' : '', question: '请补充目标用户规模。', evidence: { confirmedFacts: ['项目名称已确认'], sources: ['当前项目背景'], recommendations: ['补充资料'], assumptions: ['规模待确认'], risks: ['人工确认权限'] } });
let responseKind = 'completed';
await page.route('**/api/connection', route => route.fulfill({ json: { status: 'configured', label: '已完成连接' } }));
await page.route('**/api/connection/test', route => route.fulfill({ json: { status: 'connected', label: '已连接' } }));
await page.route('**/api/workflow/run', route => responseKind === 'failure' ? route.fulfill({ status: 503, json: { category: 'temporarily-unavailable', message: '工作流暂时无法使用，请稍后重试。' } }) : route.fulfill({ json: result(responseKind) }));

await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle' });
assert.equal(await page.locator('#top-project-name').textContent(), '零售 AI 客服 MVP');
assert.ok(await page.getByText('当前内容为演示数据', { exact: false }).isVisible());
assert.equal(await page.locator('.path-button').count(), 5);

async function createProject(name, business) {
  await page.getByRole('button', { name: '新建项目' }).last().click();
  await page.locator('#project-form [name=name]').fill(name);
  await page.locator('#project-form [name=business]').fill(business);
  await page.locator('#project-form [name=users]').fill('业务用户');
  await page.locator('#project-form [name=stage]').fill('需求分析');
  await page.locator('#project-form [name=scope]').fill('首期范围');
  await page.locator('#project-form [name=constraints]').fill('安全约束');
  await page.locator('#project-form [name=questions]').fill('待确认事项');
  await page.locator('#project-submit').click();
  await page.waitForTimeout(80);
}
await createProject('验收项目一', '售后业务');
await createProject('验收项目二', '订单业务');
assert.equal(await page.locator('#top-project-name').textContent(), '验收项目二');
await page.getByRole('button', { name: /验收项目一/ }).click();
assert.equal(await page.locator('#context-business').textContent(), '售后业务');
await page.getByRole('button', { name: '编辑项目背景' }).click();
await page.locator('#project-form [name=stage]').fill('方案设计');
await page.locator('#project-submit').click();
assert.equal(await page.locator('#context-stage').textContent(), '方案设计');

for (const label of ['智能识别','需求分析','AI 方案设计','PRD 草稿','竞品分析']) { await page.getByRole('button', { name: label, exact: true }).click(); assert.equal(await page.locator('#task-type-label').textContent(), `当前任务 · ${label}`); }
await page.getByRole('button', { name: '订单查询 PRD' }).click();
assert.ok((await page.locator('#task-input').inputValue()).includes('订单查询能力'));
await page.getByRole('button', { name: '清空' }).click();
await page.getByRole('button', { name: '开始分析' }).click();
assert.ok(await page.locator('#input-error').isVisible());

await page.locator('#task-input').fill('请生成订单查询 PRD');
await page.getByRole('button', { name: '开始分析' }).click();
await page.getByText('真实工作流测试文档').waitFor();
assert.equal(await page.getByRole('button', { name: '开始分析' }).isDisabled(), false);
await page.getByRole('button', { name: '查看证据' }).click();
assert.ok(await page.getByText('已确认事实').isVisible());
await page.getByRole('button', { name: '关闭证据区域' }).click();
await page.getByRole('button', { name: '保存到项目' }).click();
assert.ok(await page.getByText('PRD 草稿 v1').first().isVisible());
await page.getByRole('button', { name: '继续编辑' }).click();
await page.locator('#edit-area').fill('# 修改后的 PRD');
await page.getByRole('button', { name: '保存修改' }).click();
assert.ok(await page.getByText('修改后的 PRD').isVisible());
await page.getByRole('button', { name: '重新生成' }).click();
await page.getByText('真实工作流测试文档').waitFor();
await page.getByRole('button', { name: '保存到项目' }).click();
assert.ok(await page.getByText('PRD 草稿 v2').first().isVisible());
page.once('dialog', dialog => dialog.accept());
await page.getByRole('button', { name: '删除此版本' }).click();
assert.equal(await page.getByText('PRD 草稿 v2').count(), 0);
assert.ok(await page.getByText('PRD 草稿 v1').first().isVisible());

responseKind = 'needs-input';
await page.locator('#task-input').fill('需要追问的任务');
await page.getByRole('button', { name: '开始分析' }).click();
await page.getByText('还需要你确认').waitFor();
assert.ok((await page.locator('#task-input').inputValue()).includes('补充信息'));
responseKind = 'risk';
await page.locator('#task-input').fill('高风险任务');
await page.getByRole('button', { name: '开始分析' }).click();
await page.getByText('存在风险提醒', { exact: false }).first().waitFor();
responseKind = 'failure';
await page.locator('#task-input').fill('失败任务');
await page.getByRole('button', { name: '开始分析' }).click();
await page.getByRole('button', { name: '重新尝试' }).waitFor();
assert.equal(await page.locator('#task-input').inputValue(), '失败任务');

await page.screenshot({ path: `${out}/desktop-workbench.png`, fullPage: true });
await page.reload({ waitUntil: 'networkidle' });
assert.ok(await page.getByRole('button', { name: /验收项目一/ }).isVisible());
assert.ok(await page.getByText('修改后的 PRD').isVisible());
await page.setViewportSize({ width: 390, height: 844 });
await page.locator('#sidebar').evaluate(el => el.classList.remove('open'));
await page.locator('#scrim').evaluate(el => { el.hidden = true; });
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/mobile-workbench.png`, fullPage: true });
await page.locator('#menu-button').click();
assert.ok(await page.locator('#sidebar').evaluate(el => el.classList.contains('open')));
await page.screenshot({ path: `${out}/mobile-project-drawer.png`, fullPage: true });
const unexpectedErrors = errors.filter(text => !text.includes('503 (Service Unavailable)'));
assert.equal(unexpectedErrors.length, 0, `Browser errors: ${unexpectedErrors.join('; ')}`);
await browser.close();
console.log('ACCEPTANCE_OK desktop+mobile project/task/result/version/evidence/states/persistence');
