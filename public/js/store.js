import { demoState } from './demo.js';

export const STORAGE_KEY = 'ai-pm-workbench.state.v1';
const clone = value => JSON.parse(JSON.stringify(value));

export function createStore(storage = localStorage) {
  let state;
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    state = saved?.schemaVersion === 1 && Array.isArray(saved.projects) ? saved : demoState();
  } catch { state = demoState(); }

  const persist = () => storage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (!storage.getItem(STORAGE_KEY)) persist();
  const current = () => state.projects.find(p => p.id === state.currentProjectId) || state.projects[0];
  const mutate = fn => { fn(state); persist(); return clone(state); };

  return {
    getState: () => clone(state),
    current: () => clone(current()),
    selectProject: id => mutate(s => { if (s.projects.some(p => p.id === id)) s.currentProjectId = id; }),
    selectTaskType: type => mutate(s => { s.selectedTaskType = type; }),
    createProject: data => mutate(s => {
      const now = new Date().toISOString();
      const p = { id: crypto.randomUUID(), ...data, drafts: {}, tasks: [], versions: [], createdAt: now, updatedAt: now };
      s.projects.unshift(p); s.currentProjectId = p.id;
    }),
    updateProject: data => mutate(() => Object.assign(current(), data, { updatedAt: new Date().toISOString() })),
    deleteProject: id => mutate(s => { s.projects = s.projects.filter(p => p.id !== id); if (!s.projects.length) s.projects = demoState().projects; if (s.currentProjectId === id) s.currentProjectId = s.projects[0].id; }),
    saveDraft: (type, text) => mutate(() => { current().drafts[type] = text; }),
    addTask: task => mutate(() => current().tasks.unshift({ id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...task })),
    updateTask: (id, data) => mutate(() => Object.assign(current().tasks.find(t => t.id === id), data)),
    saveVersion: version => mutate(() => {
      const p = current(), count = p.versions.filter(v => v.type === version.type).length + 1;
      const saved = { ...version, id: crypto.randomUUID(), title: `${version.typeLabel} v${count}`, savedAt: new Date().toISOString() };
      p.versions.unshift(saved);
      const task = p.tasks.find(t => t.id === version.taskId); if (task) task.versionId = saved.id;
    }),
    updateVersion: (id, content) => mutate(() => { const v = current().versions.find(x => x.id === id); if (v) { v.content = content; v.savedAt = new Date().toISOString(); } }),
    deleteVersion: id => mutate(() => { current().versions = current().versions.filter(v => v.id !== id); current().tasks.forEach(t => { if (t.versionId === id) delete t.versionId; }); })
  };
}
