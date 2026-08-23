import { createStore } from './store.js';
import { TASKS, EXAMPLES, NEXT_TASK } from './task-config.js';
import { renderMarkdown } from './markdown.js';
import { DEMO_NOTICE } from './demo.js';

const mobileStyle = document.createElement('style');
mobileStyle.textContent = '@media(max-width:560px){.result-actions{display:grid;grid-template-columns:1fr 1fr}.result-actions .button{width:100%}.result-actions .danger-text{grid-column:1/-1}}';
document.head.append(mobileStyle);

const $ = id => document.getElementById(id);
const store = createStore();
const ui = { running: false, controller: null, runTaskId: '', result: null, selectedVersionId: '', editing: false, editBackup: '', search: '', step: 0, timers: [] };
const stepLabels = ['理解任务', '整理资料', '生成交付物', '风险与事实检查'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);
const fmt = value => new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
const current = () => store.current();
const selectedType = () => store.getState().selectedTaskType;

function toast(text){const el=$('toast');el.textContent=text;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2600)}
function connectionUi(status,label,detail=''){
  ['connection-dot','connection-dialog-dot'].forEach(id=>{$(id).className=`status-dot ${status==='configured'||status==='connected'?'connected':status==='connecting'?'connecting':status==='failed'?'failed':''}`});
  $('connection-label').textContent=label;$('side-connection').textContent=label;$('connection-dialog-label').textContent=label;if(detail)$('connection-detail').textContent=detail;
}
async function loadConnection(){connectionUi('connecting','正在连接','正在检查当前平台的安全配置。');try{const r=await fetch('/api/connection');if(!r.ok)throw Error();const data=await r.json();connectionUi(data.status,data.label,data.status==='configured'?'当前平台已安全配置工作流连接。':'连接信息尚未配置完整。')}catch{connectionUi('failed','连接失败','暂时无法读取连接状态，请检查应用服务。')}}

function render(){const state=store.getState(),p=current(),type=selectedType(),cfg=TASKS[type];$('top-project-name').textContent=p.name;$('context-business').textContent=p.business||'待补充';$('context-users').textContent=p.users||'待补充';$('context-stage').textContent=p.stage||'待补充';
  $('project-list').innerHTML=state.projects.filter(x=>!ui.search||`${x.name} ${x.business}`.toLowerCase().includes(ui.search)).map(x=>`<button class="project-item ${x.id===p.id?'active':''}" data-project="${x.id}"><strong>${esc(x.name)}</strong><small><span>${esc(x.stage||'未设置阶段')}</span><span>${x.tasks.length} 项</span></small></button>`).join('')||'<div class="empty-result">没有匹配项目</div>';
  const tasks=p.tasks.filter(x=>!ui.search||`${x.title} ${TASKS[x.type]?.label||''}`.toLowerCase().includes(ui.search));$('task-count').textContent=String(p.tasks.length);$('history-list').innerHTML=tasks.map(t=>`<button class="history-item" data-task="${t.id}"><strong>${esc(t.title)}</strong><small><span>${esc(TASKS[t.type]?.label||t.type)}</span><span class="history-status">${esc(t.status)}</span></small></button>`).join('')||'<div class="empty-result">暂无历史任务</div>';
  $('path-row').innerHTML=Object.entries(TASKS).map(([key,x])=>`<button class="path-button ${key===type?'active':''}" data-type="${key}">${esc(x.label)}</button>`).join('');$('task-type-label').textContent=`当前任务 · ${cfg.label}`;$('task-title').textContent=cfg.title;$('task-description').textContent=cfg.short;$('task-input').placeholder=cfg.placeholder;
  const draft=p.drafts[type]||'';if(document.activeElement!==$('task-input'))$('task-input').value=draft;$('char-count').textContent=`${$('task-input').value.length} 字`;
  $('example-list').innerHTML=EXAMPLES.map((x,i)=>`<button class="example-button" data-example="${i}">${esc(x.title)}</button>`).join('');renderResult();
}

function activeResult(){if(ui.result)return ui.result;const p=current();return p.versions.find(v=>v.id===ui.selectedVersionId)||p.versions[0]||null}
function renderResult(){const r=activeResult(),p=current(),section=$('result-section');if(!r){section.innerHTML='';return}const typeLabel=TASKS[r.type]?.label||r.typeLabel||'交付物';const saved=Boolean(r.id);const editing=ui.editing;const versions=p.versions;
  const evidenceButton='<button class="button secondary" data-action="evidence">查看证据</button>';section.innerHTML=`${r.isDemo?`<div class="demo-banner">${DEMO_NOTICE}</div>`:''}<article class="result-document"><header class="result-header"><div class="result-meta"><div><span class="eyebrow">${esc(typeLabel)}</span><h2>${esc(r.title||`${typeLabel}结果`)}</h2></div>${evidenceButton}</div><div class="meta-grid"><span>项目：<b>${esc(p.name)}</b></span><span>生成时间：<b>${fmt(r.createdAt)}</b></span><span>状态：<b>${esc(r.status||'已完成')}</b></span><span>内容性质：<b>${r.isDemo?'演示内容':'真实工作流结果'}</b></span></div></header><div class="result-actions">${editing?'<button class="button primary" data-action="save-edit">保存修改</button><button class="button secondary" data-action="cancel-edit">取消编辑</button>':`<button class="button secondary" data-action="copy">复制全文</button><button class="button primary" data-action="save-result" ${saved?'disabled':''}>${saved?'已保存到项目':'保存到项目'}</button><button class="button secondary" data-action="edit-result">继续编辑</button><button class="button secondary" data-action="regenerate">重新生成</button><button class="button secondary" data-action="next-task">继续下一项</button>${saved?'<button class="button danger-text" data-action="delete-version">删除此版本</button>':''}`}</div><div class="result-body">${editing?`<textarea id="edit-area" class="edit-area">${esc(r.content)}</textarea>`:renderMarkdown(r.content)}</div></article>${versions.length?`<section class="version-strip"><header><strong>项目交付物版本</strong><span>${versions.length} 个版本</span></header><div class="version-list">${versions.map(v=>`<button class="version-chip ${v.id===r.id?'active':''}" data-version="${v.id}"><strong>${esc(v.title)}</strong><small>${fmt(v.createdAt)} · ${esc((v.input||'').slice(0,28))}</small></button>`).join('')}</div></section>`:''}`;
}

function openProject(edit=false){const p=current(),form=$('project-form');form.reset();form.dataset.mode=edit?'edit':'create';$('project-dialog-title').textContent=edit?'编辑项目背景':'新建项目';$('project-submit').textContent=edit?'保存修改':'创建项目';if(edit)Object.keys(p).forEach(k=>{if(form.elements[k])form.elements[k].value=p[k]||''});$('project-dialog').showModal();setTimeout(()=>form.elements.name.focus(),0)}
function closeSidebar(){$('sidebar').classList.remove('open');$('scrim').hidden=true}
function openEvidence(){const r=activeResult(),labels=[['confirmedFacts','已确认事实'],['sources','资料支持'],['recommendations','分析建议'],['assumptions','待验证假设'],['risks','风险与人工确认点']];$('evidence-content').innerHTML=labels.map(([k,label])=>`<section class="evidence-group"><h3>${label}</h3>${r?.evidence?.[k]?.length?`<ul>${r.evidence[k].map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p>工作流未返回这一类内容。</p>'}</section>`).join('');$('evidence-drawer').classList.add('open');$('evidence-drawer').setAttribute('aria-hidden','false');$('scrim').hidden=false}
function closeEvidence(){$('evidence-drawer').classList.remove('open');$('evidence-drawer').setAttribute('aria-hidden','true');$('scrim').hidden=true}
function renderRun(status,message=''){const panel=$('run-panel');panel.hidden=false;$('run-steps').innerHTML=stepLabels.map((x,i)=>`<li class="run-step ${i<ui.step?'done':i===ui.step&&ui.running?'active':''}">${x}</li>`).join('');$('run-title').textContent=status;$('run-note').textContent=ui.running?'正在等待工作流真实返回':'任务已停止';$('run-message').hidden=!message;$('run-message').textContent=message;$('run-message').className=`inline-alert ${/失败|无法|无权|超时|没有得到|取消/.test(message)?'error':''}`;$('failure-actions').hidden=ui.running||!message;$('run-button').disabled=ui.running;$('cancel-button').hidden=!ui.running}
function clearTimers(){ui.timers.forEach(clearTimeout);ui.timers=[]}

async function runTask(){const input=$('task-input').value.trim();if(!input){$('input-error').hidden=false;$('task-input').focus();return}if(ui.running)return;$('input-error').hidden=true;ui.running=true;ui.result=null;ui.editing=false;ui.step=0;ui.controller=new AbortController();const type=selectedType(),cfg=TASKS[type],taskId=crypto.randomUUID();ui.runTaskId=taskId;store.addTask({id:taskId,type,title:`${cfg.label} · ${input.slice(0,18)}`,input,status:'进行中'});render();renderRun('正在分析当前任务');[1,2,3].forEach((step,i)=>ui.timers.push(setTimeout(()=>{if(ui.running){ui.step=step;renderRun('正在分析当前任务')}},(i+1)*1800)));
  try{const response=await fetch('/api/workflow/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({project:current(),taskType:type,input}),signal:ui.controller.signal});const data=await response.json();if(!response.ok)throw Object.assign(Error(data.message),data);clearTimers();ui.running=false;ui.step=4;
    if(data.kind==='completed'||data.kind==='risk'){ui.result={type,typeLabel:cfg.label,title:`${cfg.label}结果`,input,content:data.content,evidence:data.evidence,status:data.kind==='risk'?'存在风险提醒':'已完成',warning:data.warning,isDemo:false,createdAt:new Date().toISOString(),taskId};store.updateTask(taskId,{status:data.kind==='risk'?'高风险':'已完成'});renderRun(data.kind==='risk'?'任务完成，存在风险提醒': '任务已完成',data.warning||'');render();setTimeout(()=>$('result-section').scrollIntoView({behavior:'smooth'}),50)}
    else if(data.kind==='needs-input'){store.updateTask(taskId,{status:'还需确认'});store.saveDraft(type,`${input}\n\n补充信息：\n${data.question}`);renderRun('还需要你确认',data.question);render();$('task-input').focus()}
    else{store.updateTask(taskId,{status:data.kind==='empty-result'?'无有效结果':'资料不足'});renderRun(data.kind==='empty-result'?'没有得到有效结果':'资料不足',data.message||data.content)}
  }catch(error){clearTimers();ui.running=false;store.updateTask(taskId,{status:error.name==='AbortError'?'已取消':'失败'});renderRun(error.name==='AbortError'?'用户已取消':'任务失败',error.name==='AbortError'?'任务已取消，输入内容仍然保留。':error.message||'暂时无法使用工作流，请检查连接后重试。');render()}
}

function saveCurrentResult(){const r=activeResult();if(!r||r.id)return;store.saveVersion({...r,typeLabel:TASKS[r.type].label});ui.result=null;ui.selectedVersionId=current().versions[0]?.id||'';toast('交付物已保存到当前项目');render()}
function continueNext(){const r=activeResult();if(!r)return;const next=NEXT_TASK[r.type]||'requirement',cfg=TASKS[next];store.selectTaskType(next);const text=`基于上一份${TASKS[r.type]?.label||'交付物'}，继续为“${current().name}”完成${cfg.label}。请继承已确认事实，单独标出新增假设，并重点处理尚未确认的问题。`;store.saveDraft(next,text);ui.result=null;ui.selectedVersionId='';render();$('task-input').focus();toast(`已推荐下一项：${cfg.label}，请确认后开始`)}

document.addEventListener('click',async e=>{const button=e.target.closest('button');if(!button)return;const action=button.dataset.action;
  if(button.dataset.project){store.selectProject(button.dataset.project);ui.result=null;ui.selectedVersionId=current().versions[0]?.id||'';closeSidebar();render();return}
  if(button.dataset.type){if(ui.running)return;store.saveDraft(selectedType(),$('task-input').value);store.selectTaskType(button.dataset.type);ui.result=null;ui.selectedVersionId='';render();return}
  if(button.dataset.example!==undefined){const x=EXAMPLES[Number(button.dataset.example)];store.selectTaskType(x.type);store.saveDraft(x.type,x.text);ui.result=null;render();$('task-input').focus();return}
  if(button.dataset.version){ui.result=null;ui.selectedVersionId=button.dataset.version;ui.editing=false;renderResult();return}
  if(button.dataset.task){const task=current().tasks.find(t=>t.id===button.dataset.task);if(task){store.selectTaskType(task.type);store.saveDraft(task.type,task.input);ui.result=null;ui.selectedVersionId=task.versionId||'';render();}return}
  if(button.hasAttribute('data-close-dialog')){button.closest('dialog').close();return}
  if(action==='new-project')openProject(false);if(action==='edit-project')openProject(true);if(action==='help')$('help-dialog').showModal();if(action==='connection')$('connection-dialog').showModal();if(action==='clear-input'){store.saveDraft(selectedType(),'');$('task-input').value='';$('char-count').textContent='0 字'}if(action==='run'||action==='retry'||action==='regenerate')runTask();if(action==='cancel')ui.controller?.abort();if(action==='evidence')openEvidence();if(action==='close-evidence')closeEvidence();
  if(action==='copy'){await navigator.clipboard.writeText(activeResult().content);toast('已复制全文')}
  if(action==='save-result')saveCurrentResult();if(action==='edit-result'){ui.editing=true;ui.editBackup=activeResult().content;renderResult();$('edit-area').focus()}if(action==='cancel-edit'){ui.editing=false;activeResult().content=ui.editBackup;renderResult()}if(action==='save-edit'){const text=$('edit-area').value;if(activeResult().id)store.updateVersion(activeResult().id,text);else activeResult().content=text;ui.editing=false;render();toast('修改已保存')}
  if(action==='next-task')continueNext();if(action==='delete-version'&&confirm('确认删除这个交付物版本吗？删除后无法在项目中恢复。')){store.deleteVersion(activeResult().id);ui.selectedVersionId=current().versions[0]?.id||'';render()}
  if(action==='test-connection'){connectionUi('connecting','正在连接','正在测试课堂工作流，请稍候。');try{const r=await fetch('/api/connection/test',{method:'POST'}),d=await r.json();if(!r.ok)throw d;connectionUi('connected','已连接','工作流可以使用，保密信息不会显示在页面中。')}catch(err){connectionUi('failed','连接失败',err.message||'暂时无法使用，请稍后再试。')}}
});

$('project-form').addEventListener('submit',e=>{const submitter=e.submitter;if(submitter?.value==='cancel')return;e.preventDefault();const form=e.currentTarget,data=Object.fromEntries(new FormData(form));if(!data.name.trim())return;if(form.dataset.mode==='edit')store.updateProject(data);else store.createProject(data);ui.result=null;ui.selectedVersionId=current().versions[0]?.id||'';form.closest('dialog').close();render();toast(form.dataset.mode==='edit'?'项目背景已更新':'项目已创建')});
$('task-input').addEventListener('input',e=>{store.saveDraft(selectedType(),e.target.value);$('char-count').textContent=`${e.target.value.length} 字`;$('input-error').hidden=true});$('search').addEventListener('input',e=>{ui.search=e.target.value.trim().toLowerCase();render()});$('menu-button').onclick=()=>{$('sidebar').classList.add('open');$('scrim').hidden=false};$('scrim').onclick=()=>{closeSidebar();closeEvidence()};
ui.selectedVersionId=current().versions[0]?.id||'';render();loadConnection();
