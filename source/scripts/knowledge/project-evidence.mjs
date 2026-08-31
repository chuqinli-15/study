import { lifecycleStages } from './classify.mjs';

const columns = ['环节', '当前判断', '已有证据', '证据缺口', '下一步'];
const stageByLabel = new Map(lifecycleStages.map((stage) => [stage.label, stage.key]));
const allStages = lifecycleStages.map((stage) => stage.key);
const wikiPattern = /\[\[(?<raw>[^\]]+)\]\]/gu;
const noEvidenceValues = new Set(['', '无', '暂无']);

function cleanCell(value) {
  return String(value || '').replace(/\\\|/gu, '|').trim();
}

function splitRow(line) {
  const text = String(line || '').trim();
  if (!text.includes('|')) return null;
  const cells = [];
  let cell = '';
  let escaped = false;
  let wikiDepth = 0;
  const body = text.replace(/^\|/u, '').replace(/\|$/u, '');
  for (let index = 0; index < body.length; index += 1) {
    const character = body[index];
    if (escaped) {
      cell += character;
      escaped = false;
    } else if (character === '\\') {
      cell += character;
      escaped = true;
    } else if (body.slice(index, index + 2) === '[[') {
      cell += '[[';
      wikiDepth += 1;
      index += 1;
    } else if (body.slice(index, index + 2) === ']]' && wikiDepth) {
      cell += ']]';
      wikiDepth -= 1;
      index += 1;
    } else if (character === '|' && !wikiDepth) {
      cells.push(cleanCell(cell));
      cell = '';
    } else {
      cell += character;
    }
  }
  cells.push(cleanCell(cell));
  return cells;
}

function isDelimiter(cells) {
  return cells.length === columns.length && cells.every((cell) => /^:?-{3,}:?$/u.test(cell));
}

function parseWikiLinks(text) {
  return [...text.matchAll(wikiPattern)].map((match) => {
    const raw = match.groups.raw.trim();
    const pipeAt = raw.indexOf('|');
    const pathAndAnchor = (pipeAt < 0 ? raw : raw.slice(0, pipeAt)).trim();
    const label = (pipeAt < 0 ? '' : raw.slice(pipeAt + 1)).trim();
    const hashAt = pathAndAnchor.indexOf('#');
    const target = (hashAt < 0 ? pathAndAnchor : pathAndAnchor.slice(0, hashAt)).trim();
    const anchor = (hashAt < 0 ? '' : pathAndAnchor.slice(hashAt + 1)).trim();
    return {
      target,
      label: label || target,
      heading: anchor.startsWith('^') ? '' : anchor,
      block: anchor.startsWith('^') ? anchor.slice(1) : '',
    };
  });
}

function emptyEvidence(warnings) {
  return { rows: [], completeStages: [], missingStages: allStages, warnings };
}

function blankRow(stage) {
  return { stage, currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] };
}

export function extractProjectEvidence(markdown) {
  const lines = String(markdown || '').split(/\r?\n/u);
  const headingIndex = lines.findIndex((line) => /^#{1,6}\s+工作闭环证据\s*#*\s*$/u.test(line));
  if (headingIndex < 0) return emptyEvidence([{ code: 'missing-evidence-table' }]);

  let headerIndex = headingIndex + 1;
  while (headerIndex < lines.length && !lines[headerIndex].trim()) headerIndex += 1;
  const header = splitRow(lines[headerIndex]);
  const delimiter = splitRow(lines[headerIndex + 1]);
  if (!header || !delimiter || header.length !== columns.length || !header.every((cell, index) => cell === columns[index]) || !isDelimiter(delimiter)) {
    return emptyEvidence([{ code: 'malformed-evidence-table' }]);
  }

  const rows = [];
  const warnings = [];
  let dataRows = 0;
  for (let index = headerIndex + 2; index < lines.length; index += 1) {
    if (!lines[index].trim() || /^#{1,6}\s/u.test(lines[index])) break;
    if (!lines[index].includes('|')) break;
    const cells = splitRow(lines[index]);
    if (!cells || cells.length !== columns.length) return emptyEvidence([{ code: 'malformed-evidence-table' }]);
    dataRows += 1;
    const [label, currentJudgment, existingEvidence, evidenceGap, nextStep] = cells;
    const stage = stageByLabel.get(label);
    if (!stage) {
      warnings.push({ code: 'uncontrolled-evidence-stage', value: label });
      continue;
    }
    if (rows.some((row) => row.stage === stage)) return emptyEvidence([{ code: 'duplicate-evidence-stage', value: label }]);
    const cellsWithLinks = [currentJudgment, existingEvidence, evidenceGap, nextStep];
    rows.push({ stage, currentJudgment, existingEvidence, evidenceGap, nextStep, links: cellsWithLinks.flatMap(parseWikiLinks) });
  }

  if (!dataRows) {
    return {
      rows: allStages.map(blankRow),
      completeStages: [],
      missingStages: allStages,
      warnings: [{ code: 'missing-evidence-row' }],
    };
  }
  const rowsByStage = new Map(rows.map((row) => [row.stage, row]));
  const orderedRows = allStages.map((stage) => rowsByStage.get(stage) || blankRow(stage));
  for (const stage of allStages) {
    if (!rowsByStage.has(stage)) warnings.push({ code: 'missing-evidence-row', value: lifecycleStages.find((item) => item.key === stage).label });
  }
  const completeStages = orderedRows.filter((row) => !noEvidenceValues.has(row.existingEvidence)).map((row) => row.stage);
  const missingStages = allStages.filter((stage) => !completeStages.includes(stage));
  return { rows: orderedRows, completeStages, missingStages, warnings };
}
