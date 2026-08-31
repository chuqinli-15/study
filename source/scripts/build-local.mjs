import { rm } from 'node:fs/promises';
import { outputs, projectRoot, vaultRoot } from '../config/site.config.mjs';
import { assertInside } from './lib/fs-utils.mjs';
import { buildKnowledge } from './build-knowledge.mjs';
import { renderLocalSite } from './local/render.mjs';
import { validateKnowledgeSource } from './knowledge/validate.mjs';

const output = assertInside(projectRoot, outputs.local);
const model = await buildKnowledge(vaultRoot);
await validateKnowledgeSource(model, vaultRoot);
await rm(output, { recursive: true, force: true });
const report = await renderLocalSite(model, output, { vaultRoot });
console.log(`LOCAL_BUILD_OK source_root=${vaultRoot} output_root=${output} documents=${report.documents} lifecycle=${report.lifecycle.length} projects=${report.projects} warnings=${report.classificationWarnings.length} attachments=${report.copiedAttachments} missing=${report.missingAttachments}`);
