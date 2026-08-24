import { randomUUID } from 'node:crypto';
import { access, rename as fsRename, rm } from 'node:fs/promises';

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

export async function replaceOutputs(entries, { rename = fsRename } = {}) {
  if (!Array.isArray(entries) || entries.length === 0) throw new Error('至少需要一个待切换产物');
  const token = `${process.pid}-${randomUUID()}`;
  const state = entries.map((entry, index) => ({
    ...entry,
    backup: `${entry.current}.backup-${token}-${index}`,
    backedUp: false,
    installed: false,
  }));

  for (const item of state) {
    if (!(await exists(item.next))) throw new Error(`待发布产物不存在: ${item.next}`);
    if (await exists(item.backup)) throw new Error(`临时备份路径已存在: ${item.backup}`);
  }

  try {
    for (const item of state) {
      if (await exists(item.current)) {
        await rename(item.current, item.backup);
        item.backedUp = true;
      }
    }
    for (const item of state) {
      await rename(item.next, item.current);
      item.installed = true;
    }
    for (const item of state) {
      if (item.backedUp) await rm(item.backup, { recursive: true, force: true });
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const item of [...state].reverse()) {
      try {
        if (item.installed && await exists(item.current)) await rename(item.current, item.next);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    for (const item of [...state].reverse()) {
      try {
        if (item.backedUp && await exists(item.backup)) {
          if (await exists(item.current)) await rm(item.current, { recursive: true, force: true });
          await rename(item.backup, item.current);
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length) error.rollbackErrors = rollbackErrors;
    throw error;
  }
}
