import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { outputs, vaultRoot } from '../config/site.config.mjs';
import { writeJson } from './lib/fs-utils.mjs';
import { scanKnowledgeFiles } from './knowledge/scan.mjs';
import { parseKnowledgeDocument } from './knowledge/parse.mjs';
import { buildKnowledgeGraph } from './knowledge/links.mjs';
import { createKnowledgeModel } from './knowledge/model.mjs';
import { validateKnowledgeSource } from './knowledge/validate.mjs';

export function formatLifecycleCounts(lifecycle = []) {
  return lifecycle.map((stage) => `${stage.key} core=${stage.core?.length || 0} supporting=${stage.supporting?.length || 0}`).join('; ');
}

export async function buildKnowledge(sourceRoot = vaultRoot, { output = '' } = {}) {
  const files = await scanKnowledgeFiles(sourceRoot);
  const parsed = await Promise.all(files.map(async (file) => parseKnowledgeDocument({
    relativePath: file.relativePath,
    modifiedAt: file.modifiedAt,
    bytes: file.bytes,
    source: await readFile(file.absolutePath, 'utf8'),
  })));
  const graph = buildKnowledgeGraph(parsed);
  const model = createKnowledgeModel(graph.documents, graph.issues);
  model.excludedDocuments = files.excludedDocuments || 0;
  if (output) await writeJson(output, model);
  return model;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const model = await buildKnowledge(vaultRoot, { output: path.join(outputs.build, 'knowledge.json') });
  await validateKnowledgeSource(model, vaultRoot);
  const counts = model.domains.map((domain) => `${domain.label}:${domain.count}`).join(', ');
  console.log(`KNOWLEDGE_BUILD_OK root=${vaultRoot} documents=${model.totalDocuments} lifecycle=${model.lifecycle.length} projects=${model.projects.length} warnings=${model.classificationWarnings.length} issues=${model.issues.length}`);
  console.log(`LIFECYCLE_COUNTS ${formatLifecycleCounts(model.lifecycle)}`);
  console.log(`DOMAIN_COUNTS ${counts}`);
}
