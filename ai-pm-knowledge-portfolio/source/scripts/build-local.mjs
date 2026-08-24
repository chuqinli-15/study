import { rm } from 'node:fs/promises';
import { outputs, projectRoot, vaultRoot } from '../config/site.config.mjs';
import { assertInside } from './lib/fs-utils.mjs';
import { buildKnowledge } from './build-knowledge.mjs';
import { renderLocalSite } from './local/render.mjs';

const output = assertInside(projectRoot, outputs.local);
const model = await buildKnowledge(vaultRoot);
if (model.totalDocuments !== 300) throw new Error(`知识范围应为 300，实际 ${model.totalDocuments}`);
await rm(output, { recursive: true, force: true });
const report = await renderLocalSite(model, output, { vaultRoot });
console.log(`LOCAL_BUILD_OK documents=${report.documents} attachments=${report.copiedAttachments} missing=${report.missingAttachments}`);
