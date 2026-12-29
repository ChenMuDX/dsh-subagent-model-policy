import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const workspaceKey=id=>`ws-${createHash('sha256').update(id,'utf16le').digest('hex')}`;
import {apply, applyWithPackageMeta, readPackageMeta} from '../index.js';
import {defaults} from '../policy.js';
const a={provider:'p',model:'a'}, b={provider:'p',model:'b'};
function descriptor(maxActiveSubagents, over={}){
  return {ns:'subagent',applies:'live',revision:7,value:{maxDepth:2,maxActiveSubagents},
    base:{maxDepth:9,maxActiveSubagents:99},user:{maxDepth:9,maxActiveSubagents:99},schema:{},...over};
}
function fixture(){
  const events=new Map(),tools=new Map(),commands=new Map(),contexts=[],live=new Map(),sessions=new Map(),tables=new Map(),defs=new Map(),effects=[];
  let initiator, hostRoutes=[a,b], hostEnabled=true;
  const started=[];
  let globalValue={revision:0,default:null};
  let failPut=false;
  let settingsPresent=true, settingsThrow=false, settingsDescriptors=[descriptor(4)];
  let judgeAnswer=null; const judgeCalls=[];
  const table=name=>{if(!tables.has(name))tables.set(name,new Map());const data=tables.get(name);return {get:k=>data.get(k),entries:()=>data.entries(),put:async(k,v)=>{assert.match(k,/^[a-zA-Z0-9_-]+$/u,'Host per-record key must be path-safe');if(failPut){failPut=false;throw new Error('disk full');}data.set(k,structuredClone(v));},update:async(k,fn)=>{const v=fn(data.get(k));data.set(k,v);return v;}};};
  // Real Host contract: optional ctx.get('settings') -> describe({redactSecrets:true})
  // returns one descriptor per active plugin instance, whose `value` is the
  // resolved live Config. `base`/`user` must never be used as the effective value.
  const settingsService={describe(options){assert.equal(options?.redactSecrets,true,'settings capacity read must redact secrets');if(settingsThrow)throw new Error('settings unavailable');return structuredClone(settingsDescriptors);}};
  // F-75: a local backend declares `continuable: true` (0.3.0-rc.1 and later).
  // The fixture can carry that shape, none, or a provider that is absent.
  let providerShape='continuable', providerPresent=true;
  const providerOf=id=>({...providerShape==='continuable'?{continuable:true}:{},
    capabilities:providerShape==='no-capabilities'?{}:{agentOptions:true,depthLimit:true},inheritsParentContext:id==='fork'});
  const ctx={logger:{warn(){}},effect:f=>{const d=f();if(d)effects.push(d);return d;},on:(n,f)=>{if(!events.has(n))events.set(n,[]);events.get(n).push(f);return ()=>{};},get:name=>{
      if(name==='workspaceRegistry') {
        if(registryOverride) return registryOverride;
        if(!workspaces) return undefined;
        return {
          // The Host's membership truth is the ordered sessionIds ledger. A
          // fixture workspace without an explicit ledger owns every session.
          list:()=>structuredClone(workspaces).map(workspace=>({...workspace,sessionIds:Array.isArray(workspace.sessionIds)?workspace.sessionIds:[...sessions.keys()]})),
          environments:environments ?? {get:()=>undefined,mainDirectory:()=>undefined},
        };
      }
      return name==='settings'&&settingsPresent?settingsService:undefined;
    },
    agents:{get:k=>live.get(k),list:()=>[...live.values()],currentInitiator:()=>initiator},sessions:{get:k=>sessions.get(k)},
    storageDomain:{open:async()=>({table,global:{get:()=>globalValue,set:async v=>{globalValue=structuredClone(v);}},close:async()=>{}})},
    subagentModelSelection:{allowedRoutes:()=>hostEnabled?hostRoutes:undefined},subagents:{resolveMaxDepth:()=>2,getProvider:id=>providerPresent?providerOf(id):undefined,startActivation:async spec=>{started.push(spec);const child=add(spec.childId,'root',spec.agentOptions??a);await fire('agent/created',{agent:child,source:'startup'});return {childId:spec.childId};}},
    llm:{listProviders:()=>[{id:'p'}],resolveModelInfo:async(p,m)=>({provider:p,id:m,name:m}),resolveCallConfig:async c=>c,
      // The auxiliary routing call: an async iterable of stream chunks, exactly
      // like the Host service. `judgeAnswer` is the text the judge returns.
      stream:async function*(options){judgeCalls.push(options);const text=typeof judgeAnswer==='function'?judgeAnswer(options):judgeAnswer;
        if(typeof text==='string'&&text)yield{type:'text-delta',index:0,text};
        yield{type:'finish',reason:{kind:'stop'}};}},
    tools:{register:d=>{assert.equal(d.parameters.type,'object','registry requires raw object-rooted JSON Schema');assert.ok(d.parameters.properties);for(const v of Object.values(d.parameters.properties))assert.notEqual(typeof v.required,'boolean','author DSL was not compiled');tools.set(d.name,d);}},commands:{register:d=>commands.set(d.name,d)},systemPrompt:{context:c=>contexts.push(c)},
    sessionProjections:{register:d=>defs.set(d.key,d),stateOf:(s,k)=>s.evidence ?? {floor:0}},
  };
  // The Host workspace service is optional; the fixture installs it on demand.
  Object.defineProperty(ctx,'workspaceRegistry',{get(){throw new Error('cannot get property "workspaceRegistry" without inject');}});
  const descriptors=new Map();
  // F-58: the Host workspace registry is optional. The fixture can carry the
  // 0.3 shape (`{id, path, title, sessionIds}`) or the 0.4 shape
  // (`{id, title, sessionIds, defaultEnvironmentId}` plus `environments`), so
  // both project-scope shapes can be exercised without a real Host.
  let workspaces=null, sessionCwd=null, registryOverride=null, environments=null;
  const add=(id,parent,options=a)=>{const agent={id,options:{...options}};const header={id,...parent?{origin:'subagent',parentSession:parent,delegationDepth:1}:{delegationDepth:0},...(sessionCwd?{cwd:sessionCwd}:{})};const s={header,requestHeader:()=>({config:{provider:options.provider,model:options.model}}),snapshotEvents:()=>descriptors.get(id)??[]};live.set(id,agent);sessions.set(id,s);return agent;};
  const root=add('root');
  const fire=async(n,...args)=>{for(const f of events.get(n)??[])await f(...args);};
  const command=async(request,agent=root)=>{const r=await commands.get('subagent-policy').handler({agent,rawInput:JSON.stringify(request),signal:new AbortController().signal});return r.kind==='success'?JSON.parse(r.text):r;};
  const p={...defaults(2,[a,b]),enabled:true,mode:'auto',maxActive:1};
  return {ctx,tools,commands,contexts,events,live,sessions,root,add,fire,command,p,table,started,setInitiator:v=>{initiator=v;},setChildDescriptor:(id,data)=>descriptors.set(id,[{type:'subagent/descriptor',seq:0,data}]),setRoutes:v=>{hostRoutes=v;},setEnabled:v=>{hostEnabled=v;},effects,globalGet:()=>globalValue,setGlobal:v=>{globalValue=structuredClone(v);},failNextPut:()=>{failPut=true;},
    setSettings:v=>{if(v==='missing'){settingsPresent=false;settingsThrow=false;return;}if(v==='throw'){settingsPresent=true;settingsThrow=true;return;}settingsPresent=true;settingsThrow=false;settingsDescriptors=Array.isArray(v)?v:[v];},
    setJudge:v=>{judgeAnswer=v;},judgeCalls,
    // F-58: install (or remove) the Host workspace registry and the session cwd.
    setWorkspaces:v=>{workspaces=v;},setWorkspaceRegistry:v=>{registryOverride=v;},setEnvironments:v=>{environments=v;},setSessionCwd:v=>{sessionCwd=v;for(const s of sessions.values()){if(v)s.header.cwd=v;else delete s.header.cwd;}},
    setHostActive:n=>{settingsPresent=true;settingsThrow=false;settingsDescriptors=[descriptor(n)];},
    // F-75: emulate the Host's local-backend declaration shape.
    setProviderShape:v=>{providerShape=v;},
    setProviderPresent:v=>{providerPresent=v;},
    settingsPresent:()=>settingsPresent,settingsDescriptors:()=>structuredClone(settingsDescriptors)};
}
test('F-52: a preset card fills a new pool entry, and user edits win afterwards',async()=>{
  const f=fixture();
  const cards=[{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'适合写代码',limitations:'不适合长文'}];
  await apply(f.ctx, cards);
  // A new entry that a card covers takes the card text.
  let s=await f.command({action:'pool.save',expectedRevision:0,pool:[{provider:'p',model:'a',purpose:'',note:''}]});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  let entry=s.management.pool.find(row=>row.model==='a');
  assert.equal(entry.purpose,'适合写代码');
  assert.equal(entry.note,'不适合长文');
  assert.equal(entry.source,'preset');
  // The marker survives a read.
  s=await f.command({action:'read'});
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'preset');
  // A second save without changes keeps the preset text and the marker.
  s=await f.command({action:'pool.save',expectedRevision:1,pool:[{provider:'p',model:'a',purpose:'适合写代码',note:'不适合长文'}]});
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'preset');
  // The user edits the text: their words win and the entry becomes theirs.
  s=await f.command({action:'pool.save',expectedRevision:2,pool:[{provider:'p',model:'a',purpose:'我的用途',note:'我的限制'}]});
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'我的用途');
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'user');
  // The user clears it: no preset refills it.
  s=await f.command({action:'pool.save',expectedRevision:3,pool:[{provider:'p',model:'a',purpose:'',note:''}]});
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'');
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'user');
  s=await f.command({action:'pool.save',expectedRevision:4,pool:[{provider:'p',model:'a',purpose:'',note:''}]});
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'');
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'user');
});

test('F-52: a model without a card stays blank, and the client cannot send a source',async()=>{
  const f=fixture();
  const cards=[{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'S',limitations:'L'}];
  await apply(f.ctx, cards);
  let s=await f.command({action:'pool.save',expectedRevision:0,pool:[{provider:'p',model:'a',purpose:'',note:''},{provider:'p',model:'b',purpose:'',note:''}]});
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'S');
  const unmatched=s.management.pool.find(row=>row.model==='b');
  assert.equal(unmatched.purpose,'');
  assert.equal(unmatched.note,'');
  assert.equal(unmatched.source,undefined);
  // The source is Host-owned: a client that sends one is rejected.
  const r=await f.command({action:'pool.save',expectedRevision:1,pool:[{provider:'p',model:'a',purpose:'',note:'',source:'preset'}]});
  assert.equal(r.kind,'error');
  assert.match(r.text,/未知字段/);
});

test('F-52: preset text never overrides what the user already wrote',async()=>{
  const f=fixture();
  const cards=[{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'S',limitations:'L'}];
  await apply(f.ctx, cards);
  const s=await f.command({action:'pool.save',expectedRevision:0,pool:[{provider:'p',model:'a',purpose:'已有用途',note:''}]});
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'已有用途');
  assert.equal(s.management.pool.find(row=>row.model==='a').note,'');
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'user');
});

test('host installs default-off and exposes no mutation tool',async()=>{const f=fixture();await apply(f.ctx);const s=await f.command({action:'read'});assert.equal(s.policy.enabled,false);assert.equal(f.contexts[0].text({agent:f.root}),'');assert.deepEqual([...f.tools.keys()],['subagent_policy','delegate_with_policy']);});
test('optional settings absence never prevents the plugin from loading',async()=>{const f=fixture();f.setSettings('missing');await apply(f.ctx);const s=await f.command({action:'read'});assert.equal(s.host.maxActive,null);assert.equal(s.host.maxActiveKnown,false);assert.match(s.host.maxActiveReason,/未挂载/);assert.ok(s.diagnostics.some(text=>/无法确认宿主并发子智能体数量/.test(text)));});
test('user save updates only current root context',async()=>{const f=fixture();await apply(f.ctx);const s=await f.command({action:'save',expectedRevision:0,policy:f.p});assert.equal(s.revision,1);assert.ok(f.contexts[0].text({agent:f.root}).includes('v1'));const other=f.add('other');assert.equal(f.contexts[0].text({agent:other}),'');});
test('stale revision rejects without overwrite',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});const r=await f.command({action:'save',expectedRevision:0,policy:f.p});assert.equal(r.kind,'error');assert.match(r.text,/刷新/);assert.equal((await f.command({action:'read'})).revision,1);});
test('model initiated policy edits are denied',async()=>{const f=fixture();await apply(f.ctx);f.setInitiator(f.root);assert.equal((await f.command({action:'save',expectedRevision:0,policy:f.p})).kind,'error');});
test('save child cannot widen root policy',async()=>{const f=fixture();await apply(f.ctx);const child=f.add('c','root');const r=await f.command({action:'save',expectedRevision:0,policy:f.p},child);assert.equal(r.kind,'error');});
test('local sibling capacity rejects, disposal frees slot',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});const c=f.add('c','root');await f.fire('agent/created',{agent:c,source:'startup'});const d=f.add('d','root');await assert.rejects(f.fire('agent/created',{agent:d,source:'startup'}),/本地并发子智能体/);f.live.delete('d');await f.fire('agent/disposed',{agent:c});f.live.delete('c');const e=f.add('e','root');await f.fire('agent/created',{agent:e,source:'startup'});});
test('creation rejection protects workflow local children too',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxDepth:0}});const c=f.add('workflow-child','root');await assert.rejects(f.fire('agent/created',{agent:c,source:'startup'}),/深度/);});
test('snapshot coverage lists only the surviving native entries',async()=>{const f=fixture();await apply(f.ctx);const s=await f.command({action:'read'});const local=s.coverage.filter(row=>row.status==='local-admission');assert.deepEqual(local.map(row=>row.entry),['subagent','subagent_fork']);assert.ok(!/workflow|spawn_teammate|Teams/i.test(JSON.stringify(s.coverage)));});
test('outbound check catches route changes after admission',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:{...f.p,models:[f.p.models[0]]}});const c=f.add('c','root');await f.fire('agent/created',{agent:c,source:'startup'});const stream=f.events.get('llm/stream')[0];assert.throws(()=>stream({sessionId:'c',...b},()=>[]),/授权/);assert.deepEqual(stream({sessionId:'c',...a},()=>['ok']),['ok']);});
test('host revocation blocks subsequent model requests',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});const c=f.add('c','root');await f.fire('agent/created',{agent:c,source:'startup'});f.setRoutes([]);assert.throws(()=>f.events.get('llm/stream')[0]({sessionId:'c',...a},()=>[]),/撤销/);});
test('pending request is not displayed as actual model',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});const c=f.add('c','root');await f.fire('agent/created',{agent:c,source:'startup'});f.sessions.get('c').evidence={requested:a};let s=await f.command({action:'read'});assert.equal(s.runs[0].actualModel,'');f.sessions.get('c').evidence={requested:a,actual:b};s=await f.command({action:'read'});assert.equal(s.runs[0].actualModel,'b');assert.equal(s.runs[0].evidence,'assistant/message');});
test('later root policy updates future delegation context but not existing model binding',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});const c=f.add('c','root');await f.fire('agent/created',{agent:c,source:'startup'});await f.command({action:'save',expectedRevision:1,policy:{...f.p,mode:'fixed',fixedProvider:'p',fixedModel:'b'}});assert.ok(f.contexts[0].text({agent:c}).includes('v2'));assert.deepEqual(f.events.get('llm/stream')[0]({sessionId:'c',...a},()=>['ok']),['ok']);});
test('custom creation without an explicit route is judged, and refused when no candidate fits',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});await assert.rejects(f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple'}, {agent:f.root,signal:new AbortController().signal}),/默认模型/);
  assert.equal(f.started.length,0,'a refused delegation starts no activation');
});
test('F-54: the judge routes an auto delegation, and the default model only covers a miss',async()=>{
  const f=fixture();await apply(f.ctx);
  const saved=await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxActive:2,routingDefault:b}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  // The judge names a candidate: it wins over the default model.
  f.setJudge('{"provider":"p","model":"a"}');
  const out=await f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple'},{agent:f.root,signal:new AbortController().signal});
  assert.equal(out.provider,'p');assert.equal(out.model,'a');assert.equal(out.routingSource,'llm');
  assert.equal(f.judgeCalls.length,1);
  assert.equal(f.judgeCalls[0].purpose,'subagent-policy-routing');
  const asked=JSON.parse(f.judgeCalls[0].messages[0].content[0].text);
  assert.equal(asked.task,'task');
  assert.deepEqual(asked.candidates.map(c=>c.model).sort(),['a','b']);
  assert.ok(asked.candidates.every(c=>'scenarios' in c&&'limitations' in c),'capability cards travel with the candidates');
  // The judge cannot answer: the configured default model is used instead.
  f.setJudge(null);
  const fallback=await f.tools.get('delegate_with_policy').execute({prompt:'task2',description:'test2',reason:'simple'},{agent:f.root,signal:new AbortController().signal});
  assert.equal(fallback.model,'b');assert.equal(fallback.routingSource,'default');
});
test('F-54: an answer outside the candidate set never becomes a route',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:f.p});
  f.setJudge('{"provider":"p","model":"not-a-candidate"}');
  await assert.rejects(f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple'},{agent:f.root,signal:new AbortController().signal}),/默认模型/);
  assert.equal(f.started.length,0,'an answer outside the candidates starts no activation');
  // A fenced answer is still read as the candidate it names.
  f.setJudge('```json\n{"provider":"p","model":"a"}\n```');
  const out=await f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple'},{agent:f.root,signal:new AbortController().signal});
  assert.equal(out.model,'a');assert.equal(out.routingSource,'llm');
});
test('F-54: an explicit route stays untouched and skips the judge',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,routingDefault:b}});
  f.setJudge('{"provider":"p","model":"a"}');
  const out=await f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple',...b},{agent:f.root,signal:new AbortController().signal});
  assert.equal(out.model,'b');assert.equal(out.routingSource,undefined);
  assert.equal(f.judgeCalls.length,0);
});
test('F-54: a route that loses authorization during the judge call is not used',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:f.p});
  f.setJudge(()=>{f.setRoutes([b]);return '{"provider":"p","model":"a"}';});
  await assert.rejects(f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple'},{agent:f.root,signal:new AbortController().signal}),/默认模型/);
  assert.equal(f.started.length,0,'a route that lost authorization starts no activation');
});
test('F-54: the routing decision is recorded on the run',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:f.p});
  f.setJudge('{"provider":"p","model":"a"}');
  await f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple'},{agent:f.root,signal:new AbortController().signal});
  const row=[...f.table('runs').entries()][0][1];
  assert.equal(row.routingSource,'llm');
  assert.equal(row.requestedModel,'a');
});
test('F-58: the project scope is unavailable without a workspace, and says why',async()=>{
  const f=fixture();await apply(f.ctx);
  const s=await f.command({action:'read'});
  assert.equal(s.scope.available,false);
  assert.equal(s.scope.applied,false);
  assert.equal(s.scope.project,null);
  assert.match(s.scope.reason,/工作区服务|工作目录|已注册工作区/);
  // Turning it on without a project is refused with that reason.
  const r=await f.command({action:'scope.save',expectedRevision:0,scope:'project'});
  assert.equal(r.kind,'error');
  assert.match(r.text,/工作区服务|工作目录|已注册工作区/);
});
test('0.4.0 contract: workspace membership comes from the sessionIds ledger, not the directory',async()=>{
  const f=fixture();
  f.setWorkspaces([{id:'w',title:'demo',defaultEnvironmentId:'e1',sessionIds:['root']}]);
  f.setEnvironments({
    get:id=>id==='e1'?{resources:[{kind:'dir',path:'G:/workspace-main'},{kind:'dir',path:'G:/workspace-extra'},{kind:'file',path:'G:/not-a-dir'}]}:undefined,
    mainDirectory:id=>id==='e1'?'G:/workspace-main':undefined,
  });
  // The session cwd is outside the workspace: membership still holds through
  // the Host's ledger, which is the single truth of project scope.
  f.setSessionCwd('G:/somewhere-else');
  await apply(f.ctx);
  const read=await f.command({action:'read'});
  assert.equal(read.scope.available,true);
  assert.equal(read.scope.project?.id,'w');
  assert.equal(read.scope.project?.path,'G:/workspace-main');
  assert.deepEqual(read.scope.project?.paths,['G:/workspace-main','G:/workspace-extra']);
  assert.equal(read.scope.reason,'');
  assert.ok(!read.diagnostics.includes('本会话不属于任何已注册工作区，项目级不可用'));
});
test('0.3.x contract: path is the only directory and produces one path entry',async()=>{
  const f=fixture();
  f.setWorkspaces([{id:'w',title:'demo',path:'G:/project',sessionIds:['root']}]);
  f.setSessionCwd('G:/anywhere-else');
  await apply(f.ctx);
  const read=await f.command({action:'read'});
  assert.equal(read.scope.available,true);
  assert.equal(read.scope.project.id,'w');
  assert.equal(read.scope.project.path,'G:/project');
  assert.deepEqual(read.scope.project.paths,['G:/project']);
});
test('0.4.0 contract: an unreadable environment keeps membership with empty directories',async()=>{
  const cases=[
    {get:()=>undefined,mainDirectory:()=> 'G:/must-not-be-used'},
    {get:()=>({resources:[{kind:'dir',path:'G:/workspace-main'}]}),mainDirectory:()=>{throw new Error('environment not found');}},
  ];
  for(const environments of cases){
    const f=fixture();
    f.setWorkspaces([{id:'w',title:'demo',defaultEnvironmentId:'e1',sessionIds:['root']}]);
    f.setEnvironments(environments);
    await apply(f.ctx);
    const read=await f.command({action:'read'});
    assert.equal(read.scope.available,true);
    assert.equal(read.scope.project.id,'w');
    assert.equal(read.scope.project.path,'');
    assert.deepEqual(read.scope.project.paths,[]);
  }
});
test('F-58: duplicate workspace membership takes the first list entry and says so',async()=>{
  const f=fixture();
  f.setWorkspaces([{id:'first',title:'A',path:'G:/a',sessionIds:['root']},{id:'second',title:'B',path:'G:/b',sessionIds:['root']}]);
  await apply(f.ctx);
  const read=await f.command({action:'read'});
  assert.equal(read.scope.available,true);
  assert.equal(read.scope.project.id,'first');
  assert.match(read.scope.reason,/匹配到多个工作区，已取第一个/);
  assert.ok(read.diagnostics.includes(read.scope.reason));
});
test('F-66: a workspace has one shared library; the session and the project only point at it',async()=>{
  const f=fixture();
  f.setWorkspaces([{id:'w1',path:process.cwd(),title:'demo'}]);
  f.setSessionCwd(process.cwd());
  await apply(f.ctx);
  // The shared record holds the pool and the strategies.
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{provider:'p',model:'a',purpose:'',note:''}]});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'项目策略',type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const strategyId=saved.management.strategies.find(row=>row.name==='项目策略').id;
  // The session selects the strategy for itself: the session pointer.
  const enabled=await f.command({action:'strategy.enable',expectedRevision:0,id:strategyId});
  assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  const read=await f.command({action:'read'});
  assert.equal(read.scope.available,true);
  assert.equal(read.scope.project.id,'w1');
  assert.equal(read.scope.sessionStrategyId,strategyId);
  assert.equal(read.scope.projectStrategyId,'');
  assert.equal(read.effective.source,'session');
  assert.equal(read.effective.strategyName,'项目策略');
  // The project pointer names the same entry of the shared library.
  const on=await f.command({action:'scope.save',expectedRevision:read.scope.libraryRevision,scope:'project',id:strategyId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  assert.equal(on.scope.projectStrategyId,strategyId);
  assert.equal(on.effective.source,'session','the session pointer wins (ADR-030)');
  // The project record keeps the compatibility flag; the precedence never reads it.
  const projectRecord=[...f.table('projects').entries()][0][1];
  assert.equal(projectRecord.applied,true);
  assert.equal(projectRecord.path,process.cwd());
  // Clearing the session pointer falls through to the project pointer. The
  // session pointer is checked against the session record's own version.
  const cleared=await f.command({action:'scope.save',expectedRevision:enabled.scope.sessionRevision,scope:'session'});
  assert.equal(cleared.kind,undefined,JSON.stringify(cleared));
  assert.equal(cleared.scope.sessionStrategyId,'');
  assert.equal(cleared.effective.source,'project');
  assert.equal(cleared.effective.strategyName,'项目策略');
  // Clearing the project pointer falls through to the Host.
  const off=await f.command({action:'scope.save',expectedRevision:on.scope.libraryRevision,scope:'project'});
  assert.equal(off.kind,undefined,JSON.stringify(off));
  assert.equal(off.scope.projectStrategyId,'');
  assert.equal(off.effective.source,'host');
  const kept=[...f.table('projects').entries()][0][1];
  assert.equal(kept.applied,false);
  assert.ok(kept.library!==undefined||kept.policy,'the project record is kept, not deleted');
});
test('F-66: two sessions of one workspace share one library, and the session pointer wins',async()=>{
  const f=fixture();
  f.setWorkspaces([{id:'w1',path:process.cwd(),title:'demo'}]);
  f.setSessionCwd(process.cwd());
  await apply(f.ctx);
  const other=f.add('other');   // independent root, not a child inheriting root's policy
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{provider:'p',model:'a',purpose:'',note:''}]});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'共享策略',type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const strategyId=saved.management.strategies.find(row=>row.name==='共享策略').id;
  // The project pointer makes the shared strategy govern every session of the
  // workspace.
  const on=await f.command({action:'scope.save',expectedRevision:saved.scope.libraryRevision,scope:'project',id:strategyId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  const otherRead=await f.command({action:'read'},other);
  assert.equal(otherRead.effective.source,'project');
  assert.equal(otherRead.effective.strategyName,'共享策略');
  assert.equal(otherRead.policy.enabled,true);
  // Editing the shared library is visible to every session of the workspace.
  const before=[...f.table('pools').entries()][0][1].revision;
  const saved2=await f.command({action:'strategy.save',expectedRevision:otherRead.scope.libraryRevision,strategy:{name:'共享改名',type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'a',strategyText:''}},other);
  assert.equal(saved2.kind,undefined,JSON.stringify(saved2));
  const after=[...f.table('pools').entries()][0][1];
  assert.equal(after.revision,before+1);
  assert.ok(after.strategies.some(row=>row.name==='共享改名'));
  // The other session's own record was not touched by the shared edit.
  assert.equal([...f.table('policies').entries()].find(([key])=>key==='other'),undefined);
  const shared=await f.command({action:'read'});
  assert.ok(shared.management.strategies.some(row=>row.name==='共享改名'));
  // A panel holding a stale library version cannot write the shared library.
  const stale=await f.command({action:'scope.save',scope:'project',expectedRevision:otherRead.scope.libraryRevision},other);
  assert.equal(stale.kind,'error');
  assert.match(stale.text,/版本冲突/);
});
test('F-66: a session pointer survives a change of the shared library',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const second=f.add('second');   // B: a session pointer of its own.
  const third=f.add('third');     // A: no pointer, it follows the project.
  // The shared record holds the pool and the strategies.
  const seeded=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a,b].map(route=>({...route,purpose:'',note:''}))});
  assert.equal(seeded.kind,undefined,JSON.stringify(seeded));
  const saved=await f.command({action:'strategy.save',expectedRevision:seeded.revision,strategy:{name:'项目策略',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const strategyId=saved.management.strategies.find(row=>row.name==='项目策略').id;
  const own=await f.command({action:'strategy.save',expectedRevision:saved.revision,strategy:{name:'会话策略',type:'fixed',models:[b],fixedProvider:b.provider,fixedModel:b.model,strategyText:''}});
  assert.equal(own.kind,undefined,JSON.stringify(own));
  const ownId=own.management.strategies.find(row=>row.name==='会话策略').id;
  // B selects its own strategy; the project selects the shared one.
  const secondEnabled=await f.command({action:'strategy.enable',expectedRevision:0,id:ownId},second);
  assert.equal(secondEnabled.kind,undefined,JSON.stringify(secondEnabled));
  const on=await f.command({action:'scope.save',scope:'project',expectedRevision:own.scope.libraryRevision,id:strategyId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  assert.equal(on.scope.projectStrategyId,strategyId);
  // A follows the project, B keeps its own pointer.
  const aRead=await f.command({action:'read'},third);
  assert.equal(aRead.effective.source,'project');
  assert.equal(aRead.effective.strategyName,'项目策略');
  const bRead=await f.command({action:'read'},second);
  assert.equal(bRead.effective.source,'session');
  assert.equal(bRead.policy.fixedModel,'b');
  // The shared library changes: the project pointer follows it, B keeps its own.
  const renamed=await f.command({action:'strategy.save',expectedRevision:on.scope.libraryRevision,strategy:{id:strategyId,name:'项目策略改名',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}},second);
  assert.equal(renamed.kind,undefined,JSON.stringify(renamed));
  const aAfter=await f.command({action:'read'},third);
  assert.equal(aAfter.effective.source,'project');
  assert.equal(aAfter.effective.strategyName,'项目策略改名');
  const bAfter=await f.command({action:'read'},second);
  assert.equal(bAfter.effective.source,'session');
  assert.equal(bAfter.policy.fixedModel,'b');
});
test('F-66: a panel holding the session version cannot write the project pointer',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a].map(route=>({...route,purpose:'',note:''}))});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'项目策略',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const strategyId=saved.management.strategies.find(row=>row.name==='项目策略').id;
  const enabled=await f.command({action:'strategy.enable',expectedRevision:0,id:strategyId});
  assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  // The project pointer is set: the shared record is at version 2.
  const on=await f.command({action:'scope.save',scope:'project',expectedRevision:saved.scope.libraryRevision,id:strategyId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  assert.equal(on.scope.projectStrategyId,strategyId);
  const sharedBefore=f.table('pools').get(workspaceKey('w'));
  assert.equal(sharedBefore.revision,3);
  // The session record has a version of its own — that is what a panel that
  // edits the session still holds after the shared library was changed.
  const sessionRead=await f.command({action:'read',editTarget:'session'});
  assert.equal(sessionRead.scope.sessionRevision,1);
  assert.notEqual(sessionRead.scope.sessionRevision,sharedBefore.revision);
  const stale=await f.command({action:'scope.save',scope:'project',expectedRevision:sessionRead.scope.sessionRevision});
  assert.equal(stale.kind,'error','the session version must not write the project pointer');
  assert.match(stale.text,/版本冲突/);
  // Neither the pointer nor the shared library changed.
  assert.deepEqual(f.table('pools').get(workspaceKey('w')),sharedBefore);
  assert.equal((await f.command({action:'read'})).scope.projectStrategyId,strategyId);
});
test('F-66: the two pointers are checked against their own record versions',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a].map(route=>({...route,purpose:'',note:''}))});
  const strategySaved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'项目策略',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(strategySaved.kind,undefined,JSON.stringify(strategySaved));
  const strategyId=strategySaved.management.strategies.find(row=>row.name==='项目策略').id;
  // The session record has no pointer yet; the shared record is at version 2.
  const read=await f.command({action:'read'});
  assert.equal(read.scope.libraryRevision,2);
  assert.equal(read.scope.sessionRevision,0);
  assert.equal(read.scope.sessionStrategyId,'');
  // The session version is not the library version: the write is refused.
  const wrong=await f.command({action:'scope.save',scope:'project',expectedRevision:read.scope.sessionRevision,id:strategyId});
  assert.equal(wrong.kind,'error');
  assert.match(wrong.text,/版本冲突/);
  assert.equal(f.table('pools').get(workspaceKey('w')).projectStrategyId,'','nothing was written');
  // The library version writes the project pointer.
  const on=await f.command({action:'scope.save',scope:'project',expectedRevision:read.scope.libraryRevision,id:strategyId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  assert.equal(on.scope.projectStrategyId,strategyId);
  assert.equal(f.table('pools').get(workspaceKey('w')).revision,3);
  // The session pointer is checked against the session record's version.
  const stale=await f.command({action:'scope.save',scope:'session',expectedRevision:read.scope.libraryRevision,id:strategyId});
  assert.equal(stale.kind,'error');
  assert.match(stale.text,/版本冲突/);
  assert.equal(f.table('pools').get(workspaceKey('w')).projectStrategyId,strategyId,'the project pointer stays on');
  const pointed=await f.command({action:'scope.save',scope:'session',expectedRevision:read.scope.sessionRevision,id:strategyId});
  assert.equal(pointed.kind,undefined,JSON.stringify(pointed));
  assert.equal(pointed.scope.sessionStrategyId,strategyId);
  assert.equal(pointed.effective.source,'session');
  // Clearing the session pointer needs the session record's version again.
  const cleared=await f.command({action:'scope.save',scope:'session',expectedRevision:pointed.scope.sessionRevision});
  assert.equal(cleared.kind,undefined,JSON.stringify(cleared));
  assert.equal(cleared.scope.sessionStrategyId,'');
  assert.equal(cleared.effective.source,'project');
});
// F-66: a pool write refused by a version conflict must leave the record it
// would have written exactly as it was: content and version alike.
test('F-66: a pool write refused by a version conflict changes nothing',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const seedPool=[a,b].map(route=>({...route,purpose:'',note:''}));
  const seeded=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:seedPool});
  assert.equal(seeded.kind,undefined,JSON.stringify(seeded));
  const storedBefore=f.table('pools').get(workspaceKey('w'));
  const readBefore=await f.command({action:'read'});
  assert.equal(readBefore.management.poolRevision,storedBefore.revision);
  const nextPool=[b].map(route=>({...route,purpose:'',note:''}));
  // The two numbers must name one version: a panel that mixes them is refused.
  const mixed=await f.command({action:'pool.save',expectedRevision:storedBefore.revision,
    expectedPoolRevision:storedBefore.revision-1,pool:nextPool});
  assert.equal(mixed.kind,'error');
  assert.equal(JSON.parse(mixed.text).code,'conflict','the answer carries a stable fact, not a sentence');
  assert.deepEqual(f.table('pools').get(workspaceKey('w')),storedBefore);
  // A version the shared record already left behind is refused the same way.
  const stale=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:nextPool});
  assert.equal(stale.kind,'error');
  assert.equal(JSON.parse(stale.text).code,'conflict');
  const storedAfter=f.table('pools').get(workspaceKey('w'));
  assert.equal(storedAfter.revision,storedBefore.revision);
  assert.deepEqual(storedAfter,storedBefore);
  const readAfter=await f.command({action:'read'});
  assert.equal(readAfter.revision,readBefore.revision);
  assert.equal(readAfter.management.poolRevision,readBefore.management.poolRevision);
  assert.deepEqual(readAfter.management.pool,readBefore.management.pool);
  // The very same request is accepted with the current version, so both
  // refusals above were real write attempts and not a validation shortcut.
  const accepted=await f.command({action:'pool.save',expectedRevision:storedBefore.revision,
    expectedPoolRevision:storedBefore.revision,pool:nextPool});
  assert.equal(accepted.kind,undefined,JSON.stringify(accepted));
  const storedWritten=f.table('pools').get(workspaceKey('w'));
  assert.equal(storedWritten.revision,storedBefore.revision+1);
  assert.deepEqual(storedWritten.pool.map(row=>row.model),['b']);
  // Outside a workspace the pool lives in the session's own record.
  const own=fixture();await apply(own.ctx);
  const ownSeed=await own.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:seedPool});
  assert.equal(ownSeed.kind,undefined,JSON.stringify(ownSeed));
  const ownBefore=own.table('policies').get('root');
  const ownStale=await own.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:nextPool});
  assert.equal(ownStale.kind,'error');
  assert.equal(JSON.parse(ownStale.text).code,'conflict');
  const ownAfter=own.table('policies').get('root');
  assert.equal(ownAfter.revision,ownBefore.revision);
  assert.deepEqual(ownAfter,ownBefore);
  const ownAccepted=await own.command({action:'pool.save',expectedRevision:ownBefore.revision,
    expectedPoolRevision:ownBefore.revision,pool:nextPool});
  assert.equal(ownAccepted.kind,undefined,JSON.stringify(ownAccepted));
  assert.deepEqual(own.table('policies').get('root').library.pool.map(row=>row.model),['b']);
});
test('F-66: without an explicit target the label follows the effective source',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const third=f.add('third');
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a].map(route=>({...route,purpose:'',note:''}))});
  const strategySaved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'项目策略',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(strategySaved.kind,undefined,JSON.stringify(strategySaved));
  const strategyId=strategySaved.management.strategies.find(row=>row.name==='项目策略').id;
  const enabled=await f.command({action:'strategy.enable',expectedRevision:0,id:strategyId});
  assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  const on=await f.command({action:'scope.save',scope:'project',expectedRevision:enabled.scope.libraryRevision,id:strategyId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  // A session with its own pointer: the effective source is the session.
  const own=await f.command({action:'read'});
  assert.equal(own.effective.source,'session');
  assert.equal(own.management.editTarget,'session');
  // A session without one: the project governs it, so the label says so.
  const project=await f.command({action:'read'},third);
  assert.equal(project.effective.source,'project');
  assert.equal(project.management.editTarget,'project');
  // The read-only tool answers the same way.
  const tool=await f.tools.get('subagent_policy').execute({}, {agent:third,signal:new AbortController().signal});
  assert.equal(tool.effective.source,'project');
  assert.equal(tool.management.editTarget,'project');
  // An explicit target is always answered as it was asked for.
  const explicit=await f.command({action:'read',editTarget:'session'},third);
  assert.equal(explicit.management.editTarget,'session');
  const explicitProject=await f.command({action:'read',editTarget:'project'},third);
  assert.equal(explicitProject.management.editTarget,'project');
});
test('F-66: an explicit session pointer beats the project pointer; clearing it uses the project one',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd()}]);
  await apply(f.ctx); const second=f.add('second'), third=f.add('third');
  // The shared record holds the pool and the strategies of the workspace.
  const seeded=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a,b].map(route=>({...route,purpose:'',note:''}))});
  assert.equal(seeded.kind,undefined,JSON.stringify(seeded));
  const project=await f.command({action:'strategy.save',expectedRevision:seeded.revision,strategy:{name:'项目策略',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(project.kind,undefined,JSON.stringify(project));
  const projectId=project.management.strategies.find(row=>row.name==='项目策略').id;
  const own=await f.command({action:'strategy.save',expectedRevision:project.revision,strategy:{name:'会话策略',type:'fixed',models:[b],fixedProvider:b.provider,fixedModel:b.model,strategyText:''}});
  assert.equal(own.kind,undefined,JSON.stringify(own));
  const ownId=own.management.strategies.find(row=>row.name==='会话策略').id;
  // B points at its own strategy, the project at the shared one.
  const secondEnabled=await f.command({action:'strategy.enable',expectedRevision:0,id:ownId},second);
  assert.equal(secondEnabled.kind,undefined,JSON.stringify(secondEnabled));
  const on=await f.command({action:'scope.save',scope:'project',expectedRevision:own.scope.libraryRevision,id:projectId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  const local=await f.command({action:'read'},second), inherited=await f.command({action:'read'},third);
  assert.equal(local.effective.source,'session'); assert.equal(local.policy.fixedModel,'b');
  assert.equal(inherited.effective.source,'project'); assert.equal(inherited.policy.fixedModel,'a');
  // Clearing B's pointer falls back to the project pointer.
  const cleared=await f.command({action:'scope.save',scope:'session',expectedRevision:secondEnabled.scope.sessionRevision},second);
  assert.equal(cleared.kind,undefined,JSON.stringify(cleared));
  assert.equal(cleared.effective.source,'project'); assert.equal(cleared.policy.fixedModel,'a');
  assert.equal(f.table('pools').get(workspaceKey('w')).projectStrategyId,projectId);
});
test('F-66: the plugin switch hands this session to the Host, whatever the pointers say',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a].map(route=>({...route,purpose:'',note:''}))});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const id=saved.management.strategies[0].id;
  const enabled=await f.command({action:'strategy.enable',expectedRevision:0,id});
  assert.equal(enabled.effective.source,'session');
  // The switch off: the Host decides, both pointers are ignored.
  const off=await f.command({action:'plugin.toggle',expectedRevision:enabled.scope.sessionRevision,pluginOn:false});
  assert.equal(off.kind,undefined,JSON.stringify(off));
  assert.equal(off.scope.pluginOn,false);
  assert.equal(off.effective.source,'off');
  assert.equal(off.policy.enabled,false);
  assert.equal(off.scope.sessionStrategyId,'','the session choice is dropped with the switch');
  assert.equal(f.contexts[0].text({agent:f.root}),'','nothing is injected while the switch is off');
  // The switch on again: with the pointer dropped, the session falls to the Host.
  const on=await f.command({action:'plugin.toggle',expectedRevision:off.scope.sessionRevision,pluginOn:true});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  assert.equal(on.effective.source,'host');
  assert.equal(on.policy.enabled,false);
  // A stale version is refused, and so is a value that is not a boolean.
  const stale=await f.command({action:'plugin.toggle',expectedRevision:off.scope.sessionRevision,pluginOn:false});
  assert.equal(stale.kind,'error');
  const bad=await f.command({action:'plugin.toggle',expectedRevision:on.scope.sessionRevision,pluginOn:'yes'});
  assert.equal(bad.kind,'error');
});

test('F-66: one strategy can be the pointer of both the session and the project',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const id=saved.management.strategies[0].id;
  const sessionPick=await f.command({action:'scope.save',scope:'session',id,expectedRevision:saved.scope.sessionRevision});
  assert.equal(sessionPick.kind,undefined,JSON.stringify(sessionPick));
  assert.equal(sessionPick.effective.source,'session');
  // The same strategy is then picked for the project: both pointers may name it.
  const projectPick=await f.command({action:'scope.save',scope:'project',id,expectedRevision:sessionPick.scope.libraryRevision});
  assert.equal(projectPick.kind,undefined,JSON.stringify(projectPick));
  assert.equal(projectPick.scope.projectStrategyId,id);
  assert.equal(projectPick.scope.sessionStrategyId,id);
  // The session pointer still wins the effective layer.
  assert.equal(projectPick.effective.source,'session');
  // Dropping the session pointer falls back to the project pointer.
  const dropped=await f.command({action:'scope.save',scope:'session',expectedRevision:projectPick.scope.sessionRevision});
  assert.equal(dropped.kind,undefined,JSON.stringify(dropped));
  assert.equal(dropped.effective.source,'project');
  assert.equal(dropped.scope.sessionStrategyId,'');
});

test('F-66: the Host concurrency ceiling is read from the subagents service getter',async()=>{
  const f=fixture();await apply(f.ctx);
  // The real Host exposes the live ceiling on the subagents service; the
  // settings route cannot deliver it (that Config schema is wrapped in anyOf).
  f.ctx.subagents.maxActiveSubagents=6;
  const s=await f.command({action:'read'});
  assert.equal(s.host.maxActive,6);
  assert.equal(s.host.maxActiveKnown,true);
  assert.equal(s.host.maxActiveReason,undefined);
  // The ceiling is read per call, so a later Host change is visible.
  f.ctx.subagents.maxActiveSubagents=3;
  const again=await f.command({action:'read'});
  assert.equal(again.host.maxActive,3);
  // A service that reports nothing usable falls back to the settings route.
  f.ctx.subagents.maxActiveSubagents=undefined;
  const fallback=await f.command({action:'read'});
  assert.equal(fallback.host.maxActiveKnown,true,'the settings descriptor is the fallback');
  assert.equal(fallback.host.maxActive,4);
  // Both routes unknown: the capacity stays unknown and is reported.
  f.setSettings('missing');
  const unknown=await f.command({action:'read'});
  assert.equal(unknown.host.maxActiveKnown,false);
  assert.ok(unknown.host.maxActiveReason,'the reason is reported');
});

test('F-66: the deciding layer can be flipped while both pointers stay',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const id=saved.management.strategies[0].id;
  // Both layers point at the same strategy.
  const sessionPick=await f.command({action:'scope.save',scope:'session',id,expectedRevision:saved.scope.sessionRevision});
  assert.equal(sessionPick.kind,undefined,JSON.stringify(sessionPick));
  const projectPick=await f.command({action:'scope.save',scope:'project',id,expectedRevision:sessionPick.scope.libraryRevision});
  assert.equal(projectPick.kind,undefined,JSON.stringify(projectPick));
  assert.equal(projectPick.effective.source,'session','the session pointer decides by default');
  assert.equal(projectPick.scope.effectiveScope,'session');
  // Flip to the project: the project decides, both pointers stay.
  const toProject=await f.command({action:'scope.effective',effective:'project',expectedRevision:projectPick.scope.sessionRevision});
  assert.equal(toProject.kind,undefined,JSON.stringify(toProject));
  assert.equal(toProject.effective.source,'project');
  assert.equal(toProject.scope.effectiveScope,'project');
  assert.equal(toProject.scope.sessionStrategyId,id,'the session pointer is kept');
  assert.equal(toProject.scope.projectStrategyId,id,'the project pointer is kept');
  // Flip back to the session.
  const toSession=await f.command({action:'scope.effective',effective:'session',expectedRevision:toProject.scope.sessionRevision});
  assert.equal(toSession.kind,undefined,JSON.stringify(toSession));
  assert.equal(toSession.effective.source,'session');
  assert.equal(toSession.scope.effectiveScope,'session');
  assert.equal(toSession.scope.sessionStrategyId,id);
  // A value that is neither layer is refused.
  const bad=await f.command({action:'scope.effective',effective:'host',expectedRevision:toSession.scope.sessionRevision});
  assert.equal(bad.kind,'error');
});

test('F-66: a pick hands the decision to the picked layer and writes only that layer',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const one=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S1',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const two=await f.command({action:'strategy.save',expectedRevision:one.revision,strategy:{name:'S2',type:'fixed',models:[b],fixedProvider:b.provider,fixedModel:b.model,strategyText:''}});
  assert.equal(two.kind,undefined,JSON.stringify(two));
  const id1=one.management.strategies.find(row=>row.name==='S1').id;
  const id2=two.management.strategies.find(row=>row.name==='S2').id;
  const sharedBefore=f.table('pools').get(workspaceKey('w')).revision;
  // A session pick: this session is decided by the session layer at once, and
  // the project layer is not written at all.
  const sessionPick=await f.command({action:'scope.pick',scope:'session',id:id1,expectedRevision:two.scope.sessionRevision});
  assert.equal(sessionPick.kind,undefined,JSON.stringify(sessionPick));
  assert.equal(sessionPick.effective.source,'session');
  assert.equal(sessionPick.scope.effectiveScope,'session');
  assert.equal(sessionPick.scope.sessionStrategyId,id1);
  assert.equal(sessionPick.scope.projectStrategyId,'');
  assert.equal(f.table('pools').get(workspaceKey('w')).revision,sharedBefore,'the shared record is untouched');
  assert.equal(f.table('pools').get(workspaceKey('w')).projectStrategyId,'','the project default did not move');
  // A project pick: this session is decided by the project layer at once, and
  // the session pointer stays as it is.
  const projectPick=await f.command({action:'scope.pick',scope:'project',id:id2,expectedRevision:sessionPick.scope.libraryRevision});
  assert.equal(projectPick.kind,undefined,JSON.stringify(projectPick));
  assert.equal(projectPick.effective.source,'project');
  assert.equal(projectPick.scope.effectiveScope,'project');
  assert.equal(projectPick.scope.projectStrategyId,id2);
  assert.equal(projectPick.scope.sessionStrategyId,id1,'the session pointer is kept');
  assert.equal(projectPick.effective.strategyName,'S2');
  assert.equal(projectPick.policy.fixedModel,'b');
  // The project default moved because it was picked again — one shared write.
  assert.equal(f.table('pools').get(workspaceKey('w')).projectStrategyId,id2);
  assert.equal(f.table('pools').get(workspaceKey('w')).revision,sharedBefore+1);
});

test('F-66: the same strategy can be picked in both directions, and the last pick decides',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const id=saved.management.strategies[0].id;
  // The session picks it: the session layer decides.
  const sessionPick=await f.command({action:'scope.pick',scope:'session',id,expectedRevision:saved.scope.sessionRevision});
  assert.equal(sessionPick.kind,undefined,JSON.stringify(sessionPick));
  assert.equal(sessionPick.effective.source,'session');
  // The project picks the same strategy: both pointers name it, and the picked
  // layer decides at once.
  const projectPick=await f.command({action:'scope.pick',scope:'project',id,expectedRevision:sessionPick.scope.libraryRevision});
  assert.equal(projectPick.kind,undefined,JSON.stringify(projectPick));
  assert.equal(projectPick.scope.sessionStrategyId,id);
  assert.equal(projectPick.scope.projectStrategyId,id);
  assert.equal(projectPick.effective.source,'project','the picked layer decides');
  assert.equal(projectPick.scope.effectiveScope,'project');
  // The session picks it again: the session layer decides again.
  const back=await f.command({action:'scope.pick',scope:'session',id,expectedRevision:projectPick.scope.sessionRevision});
  assert.equal(back.kind,undefined,JSON.stringify(back));
  assert.equal(back.effective.source,'session');
  assert.equal(back.scope.effectiveScope,'session');
  assert.equal(back.scope.projectStrategyId,id,'the project default is kept');
});

test('F-66: the project default changes only when the project layer is picked again',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const one=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S1',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const two=await f.command({action:'strategy.save',expectedRevision:one.revision,strategy:{name:'S2',type:'fixed',models:[b],fixedProvider:b.provider,fixedModel:b.model,strategyText:''}});
  const id1=one.management.strategies.find(row=>row.name==='S1').id;
  const id2=two.management.strategies.find(row=>row.name==='S2').id;
  // The project default is S1.
  const projectPick=await f.command({action:'scope.pick',scope:'project',id:id1,expectedRevision:two.scope.libraryRevision});
  assert.equal(projectPick.kind,undefined,JSON.stringify(projectPick));
  assert.equal(projectPick.scope.projectStrategyId,id1);
  const sharedRevision=f.table('pools').get(workspaceKey('w')).revision;
  // A session pick does not move the project default.
  const sessionPick=await f.command({action:'scope.pick',scope:'session',id:id2,expectedRevision:projectPick.scope.sessionRevision});
  assert.equal(sessionPick.kind,undefined,JSON.stringify(sessionPick));
  assert.equal(sessionPick.scope.projectStrategyId,id1,'the project default did not move');
  assert.equal(f.table('pools').get(workspaceKey('w')).revision,sharedRevision,'the shared record was not written');
  // Editing the strategy does not switch the layer either.
  const edited=await f.command({action:'strategy.save',expectedRevision:sessionPick.scope.libraryRevision,strategy:{id:id2,name:'S2改名',type:'fixed',models:[b],fixedProvider:b.provider,fixedModel:b.model,strategyText:''}});
  assert.equal(edited.kind,undefined,JSON.stringify(edited));
  assert.equal(edited.scope.effectiveScope,'session','editing does not switch the layer');
  assert.equal(edited.effective.source,'session');
  assert.equal(edited.scope.projectStrategyId,id1);
});

test('F-66: a project pick leaves every other session on its own source',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const other=f.add('other');   // keeps a pointer of its own
  const third=f.add('third');   // has no pointer: it follows the project
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const one=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S1',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const two=await f.command({action:'strategy.save',expectedRevision:one.revision,strategy:{name:'S2',type:'fixed',models:[b],fixedProvider:b.provider,fixedModel:b.model,strategyText:''}});
  const id1=one.management.strategies.find(row=>row.name==='S1').id;
  const id2=two.management.strategies.find(row=>row.name==='S2').id;
  // The other session points at a strategy of its own.
  const own=await f.command({action:'strategy.enable',expectedRevision:0,id:id2},other);
  assert.equal(own.kind,undefined,JSON.stringify(own));
  // The root session picks the project default.
  const projectPick=await f.command({action:'scope.pick',scope:'project',id:id1,expectedRevision:two.scope.libraryRevision});
  assert.equal(projectPick.kind,undefined,JSON.stringify(projectPick));
  assert.equal(projectPick.effective.source,'project');
  // The other session keeps its own source; the one without a pointer follows
  // the project.
  const otherRead=await f.command({action:'read'},other);
  assert.equal(otherRead.effective.source,'session');
  assert.equal(otherRead.policy.fixedModel,'b');
  const thirdRead=await f.command({action:'read'},third);
  assert.equal(thirdRead.effective.source,'project');
  assert.equal(thirdRead.policy.fixedModel,'a');
});

test('F-66: a pick refuses an empty id, an unusable strategy, the switch off and a missing workspace',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const one=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S1',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const two=await f.command({action:'strategy.save',expectedRevision:one.revision,strategy:{name:'S2',type:'fixed',models:[b],fixedProvider:b.provider,fixedModel:b.model,strategyText:''}});
  const id1=one.management.strategies.find(row=>row.name==='S1').id;
  const id2=two.management.strategies.find(row=>row.name==='S2').id;
  // An empty id is refused, and nothing is written.
  const empty=await f.command({action:'scope.pick',scope:'session',id:'',expectedRevision:two.scope.sessionRevision});
  assert.equal(empty.kind,'error');
  assert.match(empty.text,/策略 id 无效/);
  // An id that names no strategy is refused.
  const unknown=await f.command({action:'scope.pick',scope:'session',id:'nope',expectedRevision:two.scope.sessionRevision});
  assert.equal(unknown.kind,'error');
  assert.match(unknown.text,/策略不存在/);
  // A strategy that cannot run any more is refused.
  const removed=await f.command({action:'pool.save',expectedRevision:two.scope.libraryRevision,pool:[{...a,purpose:'',note:''}]});
  assert.equal(removed.kind,undefined,JSON.stringify(removed));
  const unusable=await f.command({action:'scope.pick',scope:'session',id:id2,expectedRevision:two.scope.sessionRevision});
  assert.equal(unusable.kind,'error');
  assert.match(unusable.text,/没有可用模型/);
  // Selecting a project default also activates it here: check live authorization before either write.
  f.setRoutes([b]);
  const revoked=await f.command({action:'scope.pick',scope:'project',id:id1,expectedRevision:removed.scope.libraryRevision});
  assert.equal(revoked.kind,'error');
  assert.match(revoked.text,/未获/);
  f.setRoutes([a,b]);
  // Nothing was written by the refused picks.
  const read=await f.command({action:'read'});
  assert.equal(read.scope.sessionStrategyId,'');
  assert.equal(read.scope.projectStrategyId,'');
  assert.equal(read.scope.effectiveScope,'session');
  // The plugin's own switch is off: a pick cannot take effect.
  const off=await f.command({action:'plugin.toggle',expectedRevision:read.scope.sessionRevision,pluginOn:false});
  assert.equal(off.kind,undefined,JSON.stringify(off));
  const refused=await f.command({action:'scope.pick',scope:'session',id:id1,expectedRevision:off.scope.sessionRevision});
  assert.equal(refused.kind,'error');
  assert.match(refused.text,/插件开关已关闭/);
  // Outside a workspace the project layer does not exist.
  const g=fixture(); await apply(g.ctx);
  const outside=await g.command({action:'scope.pick',scope:'project',id:id1,expectedRevision:0});
  assert.equal(outside.kind,'error');
  assert.match(outside.text,/工作区服务|工作目录|已注册工作区/);
});

test('F-66: a session pick outside a workspace enables the strategy in the session library',async()=>{
  const f=fixture();   // no workspace and no working directory
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,pool:[{...a,purpose:'',note:''}]});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const id=saved.management.strategies[0].id;
  const pick=await f.command({action:'scope.pick',scope:'session',id,expectedRevision:saved.scope.sessionRevision});
  assert.equal(pick.kind,undefined,JSON.stringify(pick));
  assert.equal(pick.effective.source,'session');
  assert.equal(pick.scope.effectiveScope,'session');
  assert.equal(pick.policy.fixedModel,'a');
  // The project layer does not exist outside a workspace.
  const project=await f.command({action:'scope.pick',scope:'project',id,expectedRevision:pick.scope.libraryRevision});
  assert.equal(project.kind,'error');
  assert.match(project.text,/工作区服务|工作目录|已注册工作区/);
});

test('F-66: the old scope.save API is kept and still writes only the pointer',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const id=saved.management.strategies[0].id;
  // The old API writes the pointer and does not hand the decision over.
  const on=await f.command({action:'scope.save',scope:'session',id,expectedRevision:saved.scope.sessionRevision});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  assert.equal(on.scope.sessionStrategyId,id);
  assert.equal(on.effective.source,'session');
  const project=await f.command({action:'scope.save',scope:'project',id,expectedRevision:on.scope.libraryRevision});
  assert.equal(project.kind,undefined,JSON.stringify(project));
  assert.equal(project.scope.projectStrategyId,id);
  assert.equal(project.scope.effectiveScope,'session','the old API does not hand the decision over');
  assert.equal(project.effective.source,'session');
});

test('F-66: a shared record written before F-66 is merged on read and persisted by the next write',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const snapshotOf=(strategy)=>({version:1,strategyId:strategy.id,name:strategy.name,type:strategy.type,models:strategy.models,fixedProvider:strategy.fixedProvider,fixedModel:strategy.fixedModel,strategyText:'',modelsInfo:[],capturedAt:1});
  const projectStrategy={id:'p1',name:'项目策略',type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'a',strategyText:'',version:1};
  const sessionStrategy={id:'s1',name:'会话策略',type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'a',strategyText:'',version:1};
  // A legacy shared record: the pool and the cards, but no strategies.
  await f.table('pools').put(workspaceKey('w'),{revision:3,pool:[{provider:'p',model:'a',purpose:'',note:''}],cards:[]});
  // The project record holds a strategy and the strategy it had enabled.
  await f.table('projects').put(workspaceKey('w'),{applied:true,path:process.cwd(),title:'demo',revision:1,policy:{enabled:true,mode:'fixed'},
    library:{version:1,strategies:[projectStrategy],pool:[],limits:null,active:{strategyId:'p1',appliedAt:1,snapshot:snapshotOf(projectStrategy)},initialized:null}});
  // The session record holds a strategy of its own and the one it had enabled.
  await f.table('policies').put('root',{revision:2,policy:{enabled:true,mode:'fixed'},
    library:{version:1,strategies:[sessionStrategy],pool:[],limits:null,active:{strategyId:'s1',appliedAt:1,snapshot:snapshotOf(sessionStrategy)},initialized:null}});
  const read=await f.command({action:'read'});
  // The strategies are merged: the project record first, then the session one.
  assert.deepEqual(read.management.strategies.map(row=>row.id),['p1','s1']);
  // The project pointer comes from the project record's enabled strategy.
  assert.equal(read.scope.projectStrategyId,'p1');
  // The session pointer comes from the session record's enabled strategy.
  assert.equal(read.scope.sessionStrategyId,'s1');
  // The session pointer wins (ADR-030) and the strategy can still run.
  assert.equal(read.effective.source,'session');
  assert.equal(read.effective.strategyName,'会话策略');
  // The next write persists the merged list and the project pointer.
  const saved=await f.command({action:'strategy.save',expectedRevision:read.scope.libraryRevision,strategy:{name:'新策略',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const stored=f.table('pools').get(workspaceKey('w'));
  assert.deepEqual(stored.strategies.map(row=>row.name).sort(),['会话策略','新策略','项目策略'].sort());
  assert.equal(stored.projectStrategyId,'p1');
  assert.equal(stored.revision,4);
});
test('F-66: a 0.3.x storage without a shared pool record seeds the pool from the session library',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const snapshotOf=(strategy)=>({version:1,strategyId:strategy.id,name:strategy.name,type:strategy.type,models:strategy.models,fixedProvider:strategy.fixedProvider,fixedModel:strategy.fixedModel,strategyText:'',modelsInfo:[],capturedAt:1});
  const strategy={id:'s1',name:'会话策略',type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'a',strategyText:'',version:1};
  // A 0.3.x storage: policies + runs only. The pool, the cards and the enabled
  // strategy live in the session's own library; no projects or pools rows.
  await f.table('policies').put('root',{revision:2,policy:{enabled:true,mode:'fixed'},
    library:{version:1,strategies:[strategy],pool:[{provider:'p',model:'a',purpose:'',note:''}],limits:{maxDepth:2,maxActive:8},active:{strategyId:'s1',appliedAt:1,snapshot:snapshotOf(strategy)},initialized:null,cards:[{provider:'p',model:'a',purpose:'卡片',note:'',source:'preset'}]}});
  const read=await f.command({action:'read'});
  // The strategy keeps its models: the pool is seeded from the session library.
  assert.deepEqual(read.management.strategies[0].models,[{provider:'p',model:'a'}]);
  assert.equal(read.management.strategies[0].blocked,false);
  assert.equal(read.management.pool.length,1);
  assert.equal(read.management.pool[0].provider,'p');
  assert.equal(read.management.pool[0].model,'a');
  assert.equal(read.management.pool[0].purpose,'卡片','the seeded card text comes with the pool');
  assert.equal(read.scope.sessionStrategyId,'s1');
  assert.equal(read.effective.source,'session');
  // The first write persists the seeded shared record.
  const saved=await f.command({action:'strategy.save',expectedRevision:read.scope.libraryRevision,strategy:{id:'s1',name:'改名',type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const shared=f.table('pools').get(workspaceKey('w'));
  assert.equal(shared.pool.length,1);
  assert.equal(shared.pool[0].provider,'p');
  assert.equal(shared.pool[0].model,'a');
  assert.equal(shared.strategies[0].name,'改名');
  assert.equal(shared.projectStrategyId,'');
});


test('F-66: the panel can preview what a candidate pool would do to the shared strategies',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a,b].map(route=>({...route,purpose:'',note:''}))});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'固定',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const auto=await f.command({action:'strategy.save',expectedRevision:saved.revision,strategy:{name:'自选',type:'auto',models:[a,b],strategyText:''}});
  assert.equal(auto.kind,undefined,JSON.stringify(auto));
  // Removing b narrows the auto strategy; removing a blocks the fixed one.
  const preview=await f.command({action:'pool.preview',pool:[b].map(route=>({...route,purpose:'',note:''}))});
  assert.deepEqual(preview,{narrowed:['自选'],blocked:['固定']});
  // The preview writes nothing.
  assert.equal(f.table('pools').get(workspaceKey('w')).revision,auto.revision);
});

test('F-66: a blocked strategy falls through to the next layer, and the pointer is not rewritten',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a,b].map(route=>({...route,purpose:'',note:''}))});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'固定',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const fixedId=saved.management.strategies[0].id;
  const auto=await f.command({action:'strategy.save',expectedRevision:saved.revision,strategy:{name:'自选',type:'auto',models:[b],strategyText:''}});
  const autoId=auto.management.strategies.find(row=>row.name==='自选').id;
  // The session points at the fixed strategy, the project at the auto one.
  await f.command({action:'strategy.enable',expectedRevision:0,id:fixedId});
  const on=await f.command({action:'scope.save',scope:'project',expectedRevision:auto.scope.libraryRevision,id:autoId});
  assert.equal(on.effective.source,'session');
  // The fixed target leaves the pool: the strategy is blocked, the session
  // pointer falls through to the project pointer and is not rewritten.
  const pruned=await f.command({action:'pool.save',expectedRevision:on.scope.libraryRevision,pool:[b].map(route=>({...route,purpose:'',note:''}))});
  assert.equal(pruned.kind,undefined,JSON.stringify(pruned));
  assert.equal(pruned.management.strategies.find(row=>row.id===fixedId).blocked,true);
  assert.equal(pruned.effective.source,'project');
  assert.equal(pruned.effective.strategyName,'自选');
  assert.equal(pruned.scope.sessionStrategyId,fixedId,'the pointer itself is not rewritten');
});

test('F-66: a delegation in a workspace uses the shared strategy the session points at',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a].map(route=>({...route,purpose:'',note:''}))});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const id=saved.management.strategies[0].id;
  await f.command({action:'strategy.enable',expectedRevision:0,id});
  // A child of this session is admitted under the shared strategy.
  const child=f.add('c','root');
  await f.fire('agent/created',{agent:child,source:'startup'});
  const read=await f.command({action:'read'});
  assert.equal(read.runs.length,1);
  assert.equal(read.runs[0].strategyName,'S');
  // The child is bound to the fixed model of the shared strategy.
  assert.deepEqual(f.events.get('llm/stream')[0]({sessionId:'c',...a},()=>['ok']),['ok']);
  assert.throws(()=>f.events.get('llm/stream')[0]({sessionId:'c',...b},()=>[]),/偏离固定策略/);
});

test('F-58 v15: editing an explicit target never enables it or changes the other library',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd()}]); await apply(f.ctx);
  const send=(action,editTarget,fields={})=>f.command({action,editTarget,...fields});
  for(const editTarget of ['project','session']){
    const read=await send('read',editTarget); assert.equal(read.management.editTarget,editTarget);
    const saved=await send('pool.save',editTarget,{expectedRevision:read.revision,expectedPoolRevision:read.management.poolRevision,pool:editTarget==='session'?[a]:[b]});
    assert.equal(saved.kind,undefined,JSON.stringify(saved)); assert.equal(saved.management.editTarget,editTarget);
    assert.equal(saved.scope.applied,false); assert.equal(saved.effective.source,'host');
  }
  // F-61: both targets share the workspace's one pool, so the last write is
  // what every target sees. Neither write enables a strategy.
  assert.deepEqual((await send('read','session')).management.pool.map(m=>m.model),['a']);
  assert.deepEqual((await send('read','project')).management.pool.map(m=>m.model),['a']);
  assert.equal((await send('read','unknown')).kind,'error');
});
test('F-66: the shared library holds the strategies and the pool; the session record keeps no mirror',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd()}]); await apply(f.ctx);
  const pool=await f.command({action:'pool.save',editTarget:'session',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,note:'shared note'}]});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const project=await f.command({action:'read',editTarget:'project'});
  assert.deepEqual(project.management.pool.map(row=>row.model),['a']);
  const send=(action,expectedRevision,extra)=>f.command({action,editTarget:'project',expectedRevision,...extra});
  const draft={name:'Shared',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''};
  const saved=await send('strategy.save',project.revision,{strategy:draft});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const {id}=saved.management.strategies[0];
  // The session pointer selects the shared strategy.
  const enabled=await f.command({action:'strategy.enable',expectedRevision:0,id});
  assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  const read=await f.command({action:'read'});
  assert.equal(read.management.active.snapshot.modelsInfo[0].note,'shared note');
  const edited=await send('strategy.save',saved.revision,{strategy:{...draft,id,name:'Edited'}});
  assert.equal(edited.kind,undefined,JSON.stringify(edited));
  const madeDefault=await send('strategy.default',edited.revision,{id,expectedDefaultRevision:0});
  assert.equal(madeDefault.kind,undefined,JSON.stringify(madeDefault));
  assert.equal(madeDefault.defaultSetting.snapshot.modelsInfo[0].note,'shared note');
  // The shared record holds the strategies; the session record keeps no library.
  assert.ok(f.table('pools').get(workspaceKey('w')).strategies.some(row=>row.name==='Edited'));
  assert.equal(f.table('policies').get('root').library,undefined,'the session record keeps no library copy');
  // A reference outside the pool is refused: the pool is the single source.
  const rejected=await send('strategy.save',edited.revision,{strategy:{...draft,name:'Not in pool',models:[b],fixedModel:b.model}});
  assert.equal(rejected.kind,'error');
  assert.match(rejected.text,/不在会话池/);
});

test('F-62: a preset fills an empty card, the user text wins, and the default can be restored',async()=>{
  const f=fixture();
  const cards=[{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'适合写代码',limitations:'不适合长文'}];
  await apply(f.ctx, cards);
  let s=await f.command({action:'pool.save',expectedRevision:0,pool:[{provider:'p',model:'a',purpose:'',note:''}]});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'适合写代码');
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'preset');
  // The user writes their own text: it wins over the preset.
  s=await f.command({action:'pool.note',expectedRevision:s.revision,provider:'p',model:'a',purpose:'我的用途',note:'我的限制'});
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'我的用途');
  // The restore action puts the preset content back.
  const restore={action:'pool.preset',expectedRevision:s.revision,expectedPoolRevision:s.management.poolRevision,provider:'p',model:'a',editTarget:'session'};
  assert.match((await f.command({...restore,editTarget:'invalid'})).text,/编辑目标无效/);
  assert.match((await f.command({...restore,unexpected:true})).text,/未知字段：unexpected/);
  s=await f.command(restore);
  const restored=s.management.pool.find(row=>row.model==='a');
  assert.equal(restored.purpose,'适合写代码');
  assert.equal(restored.source,'preset');
  // A model without a matching preset has no default to restore.
  s=await f.command({action:'pool.preset',expectedRevision:s.revision,provider:'p',model:'b'});
  assert.equal(s.kind,'error');
  assert.match(s.text,/没有匹配的默认能力卡/);
});
test('F-52: a blank existing pool entry shows the preset as its effective card without saving',async()=>{
  const f=fixture();
  const cards=[{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'适合写代码',limitations:'不适合长文'}];
  await apply(f.ctx, cards);
  // An entry saved blank before the preset feature existed (or by an explicit
  // clear) stays blank on disk, but the read presents the preset as effective.
  let s=await f.command({action:'pool.save',expectedRevision:0,pool:[{provider:'p',model:'a',purpose:'',note:''}]});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  const saved=f.table('policies').get('root');
  const stored=(saved.library.pool||[]).find(row=>row.model==='a');
  // Simulate the pre-F-62 blank disk state: no text, no source marker.
  delete stored.purpose; delete stored.note; delete stored.source;
  await f.table('policies').put('root',saved);
  s=await f.command({action:'read'});
  const entry=s.management.pool.find(row=>row.model==='a');
  assert.equal(entry.purpose,'适合写代码','the blank entry reads the preset scenarios');
  assert.equal(entry.note,'不适合长文','the blank entry reads the preset limitations');
  assert.equal(entry.source,'preset','the effective view marks the preset source');
  // The disk copy is untouched: reads never write.
  const again=f.table('policies').get('root');
  const storedAgain=(again.library.pool||[]).find(row=>row.model==='a');
  assert.equal(storedAgain.purpose,undefined,'the stored entry stays blank');
  assert.equal(storedAgain.source,undefined,'no source marker is persisted by a read');
  // A user edit still wins over the presented preset.
  s=await f.command({action:'pool.note',expectedRevision:s.revision,provider:'p',model:'a',purpose:'我的用途',note:'我的限制'});
  assert.equal(s.management.pool.find(row=>row.model==='a').purpose,'我的用途');
  assert.equal(s.management.pool.find(row=>row.model==='a').source,'user');
});
test('F-63: a candidate outside the pool can carry a capability card without joining the pool',async()=>{
  const f=fixture();
  await apply(f.ctx, [{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'S',limitations:'L'}]);
  // The candidate has no saved card and is not in the pool.
  const s=await f.command({action:'read'});
  const candidate=s.candidates.find(row=>row.model==='a');
  assert.ok(candidate,'the candidate exists in the catalog');
  assert.equal(candidate.preset.scenarios,'S','the raw preset is present');
  assert.equal(candidate.savedCard.purpose,'S','the blank candidate shows the preset as its effective card');
  assert.equal(candidate.savedCard.source,'preset');
  // The pool did not change and no card was persisted.
  assert.equal(s.management.pool.some(row=>row.model==='a'),false);
  const stored=f.table('policies').get('root');
  assert.equal((stored?.library?.cards||[]).length,0,'no card is written by a read');
});
test('F-63: a candidate outside the pool can carry a capability card without joining the pool',async()=>{
  const f=fixture();
  await apply(f.ctx, [{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'S',limitations:'L'}]);
  const s=await f.command({action:'pool.note',expectedRevision:0,provider:'p',model:'b',purpose:'池外说明',note:'池外限制'});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  // The card is stored, but the pool membership did not change.
  const stored=f.table('policies').get('root');
  const card=(stored.library.cards||[]).find(row=>row.model==='b');
  assert.ok(card,'the card is stored outside the pool');
  assert.equal(card.purpose,'池外说明');
  assert.equal(s.management.pool.some(row=>row.model==='b'),false);
  const read=await f.command({action:'read'});
  assert.deepEqual(read.candidates.find(row=>row.model==='b').savedCard,card);
});
test('F-61: sessions of one workspace share one pool and one set of capability cards',async()=>{
  const f=fixture(); f.setSessionCwd(process.cwd()); f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  await apply(f.ctx);
  const other=f.add('other');
  // The first session saves a pool; the second session of the same workspace
  // sees the same models and the same card text.
  const saved=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{provider:'p',model:'a',purpose:'用途',note:'限制'}]});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const seen=await f.command({action:'read'},other);
  assert.deepEqual(seen.management.pool.map(row=>row.model),['a']);
  assert.equal(seen.management.pool[0].purpose,'用途');
  assert.equal(seen.management.pool[0].note,'限制');
  // A card written in one session is visible in the other.
  await f.command({action:'pool.note',expectedRevision:seen.revision,expectedPoolRevision:seen.management.poolRevision,provider:'p',model:'a',purpose:'共享用途',note:'共享限制'});
  const after=await f.command({action:'read'},other);
  assert.equal(after.management.pool[0].purpose,'共享用途');
  assert.equal(after.management.pool[0].note,'共享限制');
  // A saved card outside the pool is visible to a distinct root in the same workspace.
  const cardSaved=await f.command({action:'pool.note',editTarget:'session',expectedRevision:after.revision,expectedPoolRevision:after.management.poolRevision,...b,purpose:'池外共享用途',note:'池外共享说明'});
  assert.equal(cardSaved.kind,undefined,JSON.stringify(cardSaved));
  const seenOutside=await f.command({action:'read',editTarget:'session'},other);
  assert.deepEqual(seenOutside.management.pool.map(row=>row.model),['a']);
  assert.deepEqual(seenOutside.candidates.find(row=>row.model==='b').savedCard,{...b,purpose:'池外共享用途',note:'池外共享说明',source:'user'});
  // A session outside any workspace keeps its own pool.
  const alone=fixture(); await apply(alone.ctx);
  const own=await alone.command({action:'pool.save',expectedRevision:0,pool:[{provider:'p',model:'b',purpose:'',note:''}]});
  assert.equal(own.kind,undefined,JSON.stringify(own));
  assert.deepEqual(own.management.pool.map(row=>row.model),['b']);
});
test('desktop regression: project limits and restoring a preset both write path-safe workspace records',async()=>{
  const f=fixture(), path=process.cwd(), id='Workspace:/例';
  f.setSessionCwd(path);
  f.setWorkspaces([{id,path}]);
  await apply(f.ctx,[{maker:'p',canonicalModel:'a',displayName:'A',aliases:[{kind:'modelId',value:'a'}],scenarios:'Default',limitations:'Limit'}]);
  let s=await f.command({action:'limits.save',editTarget:'project',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.deepEqual(s.management.limits,{maxDepth:1,maxActive:2});
  s=await f.command({action:'pool.preset',editTarget:'project',expectedRevision:s.revision,expectedPoolRevision:s.management.poolRevision,...a});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  const key=[...f.table('projects').entries()][0][0];
  assert.match(key,/^ws-[a-f0-9]{64}$/u);
  assert.equal(f.table('pools').get(key).cards[0].source,'preset');
  s=await f.command({action:'read',editTarget:'project'});
  assert.deepEqual(s.management.limits,{maxDepth:1,maxActive:2});
  assert.equal(s.management.poolRevision,1);
  f.setWorkspaces([{id:id.toLowerCase(),path}]);
  s=await f.command({action:'read',editTarget:'project'});
  assert.equal(s.revision,0);
  assert.equal(s.management.poolRevision,0);
});

test('F-58: re-registering the same directory does not inherit the former workspace ID',async()=>{
  const f=fixture(), path=process.cwd();
  f.setSessionCwd(path);
  f.setWorkspaces([{id:'old',path}]);
  await apply(f.ctx);
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[a].map(route=>({...route,purpose:'',note:''}))});
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'策略',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  const id=saved.management.strategies[0].id;
  const first=await f.command({action:'scope.save',expectedRevision:saved.scope.libraryRevision,scope:'project',id});
  assert.equal(first.scope.projectStrategyId,id);
  assert.equal(f.table('pools').get(workspaceKey('old')).projectStrategyId,id);
  f.setWorkspaces([{id:'new',path}]);
  const next=await f.command({action:'read'});
  assert.equal(next.scope.project.id,'new');
  // The new workspace has no shared record yet: the old one keeps its own.
  assert.equal(next.scope.projectStrategyId,'');
  assert.equal(next.effective.source,'host');
  assert.equal(f.table('pools').get(workspaceKey('new')),undefined);
  assert.equal(f.table('pools').get(workspaceKey('old')).projectStrategyId,id);
});
test('F-58: a session outside every workspace keeps its own scope',async()=>{
  const f=fixture();
  f.setWorkspaces([{id:'w1',path:process.cwd(),title:'other',sessionIds:['someone-else']}]);
  f.setSessionCwd(process.cwd());
  await apply(f.ctx);
  const s=await f.command({action:'read'});
  assert.equal(s.scope.available,false);
  assert.equal(s.scope.project,null);
  assert.match(s.scope.reason,/已注册工作区/);
  assert.ok(s.diagnostics.includes(s.scope.reason),'the unassigned reason is surfaced as a diagnostic');
});
test('entered but unadmitted sibling does not consume an admitted slot',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});const c=f.add('c','root');f.add('other-candidate','root');await f.fire('agent/created',{agent:c,source:'startup'});const s=await f.command({action:'read'});assert.equal(s.runs.length,1);});
test('pre-enable child is not retroactively bound or shown as verified',async()=>{const f=fixture();const c=f.add('c','root');await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});assert.deepEqual(f.events.get('llm/stream')[0]({sessionId:'c',...b},()=>['unchanged']),['unchanged']);assert.equal((await f.command({action:'read'})).runs.length,0);});
test('future grandchildren read latest root policy rather than parent creation snapshot',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxActive:2}});const c=f.add('c','root');await f.fire('agent/created',{agent:c,source:'startup'});await f.command({action:'save',expectedRevision:1,policy:{...f.p,maxActive:2,mode:'fixed',fixedProvider:'p',fixedModel:'b'}});const grandchild=f.add('grandchild','c');await assert.rejects(f.fire('agent/created',{agent:grandchild,source:'startup'}),/delegate_with_policy/);});
test('model preflight cannot relabel a creation with a newer policy version',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:f.p});let release;f.ctx.llm.resolveCallConfig=async c=>{await new Promise(r=>{release=r;});return c;};let started=false;f.ctx.subagents.startActivation=async()=>{started=true;throw new Error('must not start');};const pending=f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple',...a},{agent:f.root,signal:new AbortController().signal});await f.command({action:'save',expectedRevision:1,policy:{...f.p,mode:'fixed',fixedProvider:'p',fixedModel:'b'}});release();await assert.rejects(pending,/策略已更新/);assert.equal(started,false);});
test('delegate_with_policy passes a flat activation spec',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxActive:2,models:[f.p.models[0]]}});const child=f.add('c','root');await f.fire('agent/created',{agent:child,source:'startup'});let delegateError=null;try{await f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple',...a},{agent:f.root,signal:new AbortController().signal});}catch(e){delegateError=e;}const spec=f.started[0];assert.ok(!delegateError,'delegate should reach startActivation'+(delegateError?': '+delegateError.message:''));assert.ok(spec,'startActivation was called');assert.equal(spec.parent,f.root,'parent belongs on the top level');assert.deepEqual(spec.prompt,[{type:'text',text:'task'}],'prompt belongs on the top level');assert.equal(spec.provider,'spawn');assert.equal(spec.label,'test');assert.ok(spec.agentOptions,'agentOptions resolved onto the spec');assert.ok(spec.maxDepth>=1,'depth limit on the top level');assert.ok(spec.signal instanceof AbortSignal);assert.ok(!Object.hasOwn(spec,'request'),'the 0.2.2-rc.1 nested shape is no longer sent');});
// F-75: a local provider declares `continuable: true` since 0.3.0-rc.1. A
// backend that declares it must be admitted, and a backend without it must be
// refused with no activation side effect.
async function delegateOnce(f){
  await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxActive:2,models:[f.p.models[0]]}});
  let error=null;
  try { await f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple',...a},{agent:f.root,signal:new AbortController().signal}); }
  catch(e){ error=e; }
  return error;
}
test('F-75: a 0.3.0-rc.1 backend declaring `continuable: true` can be delegated to',async()=>{
  const f=fixture();f.setProviderShape('continuable');f.setProviderPresent(true);
  const error=await delegateOnce(f);
  assert.ok(!error,'continuable:true must pass the backend guard'+(error?': '+error.message:''));
  assert.equal(f.started.length,1,'the delegation reaches startActivation');
  const spec=f.started[0];
  assert.equal(spec.childId!==undefined,true,'the reserved child id is present');
  assert.equal(spec.provider,'spawn');
  assert.deepEqual(spec.prompt,[{type:'text',text:'task'}]);
  assert.ok(spec.agentOptions,'agentOptions resolved');
  assert.ok(spec.maxDepth>=1,'depth limit present');
});
test('F-75: a backend declaring neither shape is refused before any activation',async()=>{
  const f=fixture();f.setProviderShape('none');
  const error=await delegateOnce(f);
  assert.ok(error,'the guard must refuse the backend');
  assert.match(error.message,/缺少所需能力/,'the user sees the Chinese refusal text');
  assert.equal(f.started.length,0,'no activation may be started');
});
test('F-75: a missing provider and missing capabilities are also refused before activation',async()=>{
  const absent=fixture();absent.setProviderPresent(false);
  const e1=await delegateOnce(absent);
  assert.match(e1?.message??'',/缺少所需能力/);
  assert.equal(absent.started.length,0);
  const noCaps=fixture();noCaps.setProviderShape('no-capabilities');
  const e2=await delegateOnce(noCaps);
  assert.match(e2?.message??'',/缺少所需能力/);
  assert.equal(noCaps.started.length,0);
});
test('unavailable subagent model selection: reads degrade to none, enabled saves are refused',async()=>{const f=fixture();await apply(f.ctx);f.ctx.subagentModelSelection={allowedRoutes:()=>{throw new Error('selection service unavailable');}};const s=await f.command({action:'read'});assert.equal(s.authorization.source,'none');assert.equal(s.authorization.hostEnabled,false);assert.equal(s.authorization.hostAllowed,0);const r=await f.command({action:'save',expectedRevision:0,policy:{...f.p,models:[f.p.models[0]]}});assert.equal(r.kind,'error');assert.match(r.text,/授权/);});
// DSH 0.3.0-rc.1 exposes `allowedRoutes()` and keeps no per-Session policy
// projection. The plugin must follow the running Host.
test('DSH 0.3 contract: allowedRoutes() is the live authorization list, and the removed projection is never read',async()=>{
  const f=fixture();
  f.ctx.subagentModelSelection={allowedRoutes:()=>[{provider:'p',model:'a'},{provider:'p',model:'b'}]};
  let policyReads=0;
  f.ctx.sessionProjections={register:()=>{},stateOf:(s,k)=>{if(k==='subagentModelSelectionPolicy'){policyReads++;throw new Error('the 0.2.3 Host has no policy projection');}return undefined;}};
  await apply(f.ctx);
  const s=await f.command({action:'read'});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.deepEqual(s.authorization,{hostEnabled:true,hostAllowed:2,sessionFrozen:null,source:'host'});
  assert.deepEqual(s.candidates.filter(c=>c.authorized).map(c=>c.model).sort(),['a','b']);
  assert.equal(policyReads,0,'the removed projection must not be read');
  assert.match(s.diagnostics[0],/实时显示/);
});
test('DSH 0.3 contract: a disabled setting authorizes nothing and is not reported as a failed read',async()=>{
  const f=fixture();
  f.ctx.subagentModelSelection={allowedRoutes:()=>undefined};
  await apply(f.ctx);
  const s=await f.command({action:'read'});
  assert.equal(s.authorization.source,'none');
  assert.equal(s.authorization.hostEnabled,false);
  assert.equal(s.authorization.hostAllowed,0);
  assert.ok(!s.diagnostics.some(d=>d.includes('读取失败')),'a disabled setting is not a failed read');
});
test('DSH 0.3 contract: an invalid Host setting is reported instead of being reported as disabled',async()=>{
  const f=fixture();
  f.ctx.subagentModelSelection={allowedRoutes:()=>{const error=new Error('enabled subagent model selection requires at least one allowed model');error.code='INVALID_MODEL_SELECTION_SETTINGS';throw error;}};
  await apply(f.ctx);
  const s=await f.command({action:'read'});
  assert.equal(s.authorization.source,'none');
  assert.equal(s.authorization.hostEnabled,false);
  assert.ok(s.diagnostics.some(d=>d.includes('INVALID_MODEL_SELECTION_SETTINGS')),JSON.stringify(s.diagnostics));
  assert.ok(!s.diagnostics.includes('官方子智能体模型选择未启用；当前只能使用跟随模式。'),'a broken setting must not be reported as disabled');
});
test('DSH 0.3 contract: the outbound gate follows the live allowed routes',async()=>{
  const f=fixture();
  f.ctx.subagentModelSelection={allowedRoutes:()=>[{provider:'p',model:'a'}]};
  await apply(f.ctx);
  const saved=await f.command({action:'save',expectedRevision:0,policy:{...f.p,models:[f.p.models[0]]}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const child=f.add('c','root',a);
  await f.fire('agent/created',{agent:child,source:'startup'});
  assert.equal((await f.command({action:'read'})).runs.length,1,'the child is admitted under the live allowed routes');
  assert.deepEqual(f.events.get('llm/stream')[0]({sessionId:'c',...a},()=>['unchanged']),['unchanged']);
  // The Host revokes the route: the outbound call is refused.
  f.ctx.subagentModelSelection={allowedRoutes:()=>[{provider:'p',model:'b'}]};
  assert.throws(()=>f.events.get('llm/stream')[0]({sessionId:'c',...a},()=>['unchanged']),/撤销授权/);
});
test('read uses the live host list for a root session',async()=>{const f=fixture();await apply(f.ctx);const s=await f.command({action:'read'});assert.deepEqual(s.authorization,{hostEnabled:true,hostAllowed:2,sessionFrozen:null,source:'host'});assert.deepEqual(s.candidates.map(c=>c.model).sort(),['a','b']);assert.match(s.diagnostics[0],/实时显示/);});
test('a newly enabled host route reaches candidates, save, pool and injection',async()=>{
  const f=fixture();await apply(f.ctx);
  f.setRoutes([a,b]);
  let s=await f.command({action:'read'});
  assert.deepEqual(s.authorization,{hostEnabled:true,hostAllowed:2,sessionFrozen:null,source:'host'});
  assert.deepEqual(s.candidates.filter(c=>c.authorized).map(c=>c.model).sort(),['a','b']);
  // The saved policy can use any route the Host currently enables.
  s=await f.command({action:'save',expectedRevision:0,policy:{...f.p,mode:'fixed',fixedProvider:'p',fixedModel:'b',models:[f.p.models[1]]}});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.equal(s.revision,1);assert.deepEqual(s.policy.models.map(r=>r.model),['b']);
  assert.match(f.contexts[0].text({agent:f.root}),/"model":"b"/);
  s=await f.command({action:'pool.save',expectedRevision:1,pool:[{...b,purpose:'',note:''}]});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  // A route the Host revoked is no longer offered.
  f.setRoutes([a]);
  s=await f.command({action:'read'});
  assert.deepEqual(s.candidates.filter(c=>c.authorized).map(c=>c.model),['a']);
  const rejected=await f.command({action:'save',expectedRevision:2,policy:{...f.p,mode:'fixed',fixedProvider:'p',fixedModel:'b',models:[f.p.models[1]]}});
  assert.equal(rejected.kind,'error');assert.match(rejected.text,/未获/);
});
test('child and seeded sessions follow the live list like every other session',async()=>{
  const f=fixture();await apply(f.ctx);
  f.setRoutes([a,b]);
  const child=f.add('c','root');
  let s=await f.command({action:'read'},child);
  assert.deepEqual(s.authorization,{hostEnabled:true,hostAllowed:2,sessionFrozen:null,source:'host'});
  assert.deepEqual(s.candidates.map(c=>c.model).sort(),['a','b']);
  // A seeded root is authorized by the same live list.
  f.sessions.get('root').header.isSeeded=true;
  s=await f.command({action:'read'});
  assert.equal(s.authorization.source,'host');
  assert.deepEqual(s.candidates.map(c=>[c.model,c.authorized]),[['a',true],['b',true]]);
  f.setRoutes([b]);
  s=await f.command({action:'pool.sync',expectedRevision:s.revision});
  assert.deepEqual(s.candidates.map(c=>[c.model,c.authorized]),[['b',true]]);
  const rejected=await f.command({action:'pool.save',expectedRevision:s.revision,pool:[b]});
  assert.equal(rejected.kind,undefined,JSON.stringify(rejected));
});
test('a disabled host selection yields no candidates',async()=>{
  const f=fixture();await apply(f.ctx);f.setEnabled(false);
  const s=await f.command({action:'read'});
  assert.deepEqual(s.authorization,{hostEnabled:false,hostAllowed:0,sessionFrozen:null,source:'none'});
  assert.deepEqual(s.candidates,[]);
  assert.ok(s.diagnostics.some(text=>/未启用/.test(text)));
});
test('F-64: the live host list is not truncated but a saved pool is capped at 24',async()=>{
  const f=fixture();await apply(f.ctx);
  const routes=Array.from({length:26},(_,i)=>({provider:'p',model:`m${i}`}));
  f.setRoutes(routes);
  const s=await f.command({action:'read'});
  assert.equal(s.authorization.hostAllowed,26);
  assert.deepEqual(s.candidates.map(c=>c.model),routes.map(r=>r.model));
  assert.ok(s.candidates.every(c=>c.authorized));
  const oversized=await f.command({action:'pool.save',expectedRevision:s.revision,pool:routes.slice(0,25)});
  assert.equal(oversized.kind,'error');
  assert.match(oversized.text,/24/);
  const saved=await f.command({action:'pool.save',expectedRevision:s.revision,pool:[routes[25]]});
  assert.deepEqual(saved.management.pool.map(r=>r.model),['m25']);
});
test('a seeded root is authorized by the live list',async()=>{const f=fixture();await apply(f.ctx);f.sessions.get('root').header.isSeeded=true;const s=await f.command({action:'read'});assert.equal(s.authorization.source,'host');assert.deepEqual(s.candidates.map(c=>[c.model,c.authorized]),[['a',true],['b',true]]);});
test('save accepts a host-authorized route',async()=>{const f=fixture();await apply(f.ctx);const s=await f.command({action:'save',expectedRevision:0,policy:{...f.p,mode:'fixed',fixedProvider:'p',fixedModel:'a'}});assert.equal(s.revision,1);assert.equal(s.authorization.source,'host');});

function defaultValue(over={}){
  return {version:1,strategyId:'src',name:'默认',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:'',
    modelsInfo:[{provider:'p',model:'a',name:'A',purpose:'用途',note:'说明'}],capturedAt:1,
    sourceId:'src',sourceName:'默认',sourceVersion:1,limits:{maxDepth:1,maxActive:2},...over};
}
async function setupLibrary(f,{name='S',type='fixed',models=[a],strategyText=''}={}){
  const limits=await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  assert.equal(limits.kind,undefined,JSON.stringify(limits));
  const pool=await f.command({action:'pool.save',expectedRevision:1,pool:models.map(route=>({...route,purpose:'',note:''}))});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name,type,models,fixedProvider:type==='fixed'?a.provider:'',fixedModel:type==='fixed'?a.model:'',strategyText}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  return {id:saved.management.strategies[0].id,revision:saved.revision,strategy:saved.management.strategies[0]};
}

test('legacy v1 policy records stay readable and are not rewritten by read',async()=>{const f=fixture();await f.table('policies').put('root',{revision:3,policy:{...f.p,strategyText:'旧说明'}});await apply(f.ctx);const s=await f.command({action:'read'});assert.equal(s.revision,3);assert.equal(s.management.explicit,false);assert.equal(s.management.strategies[0].type,'auto');assert.equal(s.management.strategies[0].version,1);assert.equal(s.management.active.strategyId,'legacy');assert.equal(s.management.active.snapshot.name,'旧版会话策略');assert.match(s.preview,/v3/);assert.match(f.contexts[0].text({agent:f.root}),/v3/);assert.equal(f.table('policies').get('root').library,undefined);});

test('legacy inherit stays inherit until an explicit conversion is applied',async()=>{const f=fixture();f.setHostActive(8);const inherit={...defaults(2,[a,b]),enabled:true,mode:'inherit'};await f.table('policies').put('root',{revision:2,policy:inherit});await apply(f.ctx);let s=await f.command({action:'read'});assert.equal(s.management.strategies[0].type,'inherit');assert.equal(s.policy.mode,'inherit');const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'转换',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});assert.equal(saved.kind,undefined);assert.equal(saved.policy.mode,'inherit');assert.equal(saved.management.strategies.length,2);const enabled=await f.command({action:'strategy.enable',expectedRevision:3,id:saved.management.strategies.find(row=>row.name==='转换').id});assert.equal(enabled.kind,undefined);assert.equal(enabled.policy.mode,'fixed');assert.equal(enabled.management.strategies.find(row=>row.name==='转换').type,'fixed');});

test('new root imports the default once, closed, with only referenced models',async()=>{const f=fixture();f.setGlobal({revision:4,default:defaultValue()});await apply(f.ctx);const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});const stored=f.table('policies').get('fresh');assert.ok(stored);assert.equal(stored.policy.enabled,false);assert.equal(stored.library.strategies.length,1);assert.equal(stored.library.strategies[0].name,'默认');assert.deepEqual(stored.library.pool.map(item=>item.model),['a']);assert.deepEqual(stored.library.limits,{maxDepth:1,maxActive:2});assert.equal(stored.library.active,null);assert.deepEqual(stored.library.initialized,{at:stored.library.initialized.at,defaultRevision:4,source:'default'});const s=await f.command({action:'read'},fresh);assert.equal(s.management.strategies.length,1);assert.equal(s.policy.enabled,false);assert.equal(s.defaultSetting.snapshot.name,'默认');assert.equal(f.contexts[0].text({agent:fresh}),'');});

test('resume, seed, fork and child startup never import the default',async()=>{const f=fixture();f.setGlobal({revision:1,default:defaultValue()});await apply(f.ctx);const resumed=f.add('resumed');await f.fire('agent/created',{agent:resumed,source:'resume'});assert.equal(f.table('policies').get('resumed'),undefined);const seeded=f.add('seeded');f.sessions.get('seeded').header.isSeeded=true;await f.fire('agent/created',{agent:seeded,source:'startup'});assert.equal(f.table('policies').get('seeded'),undefined);const fork=f.add('fork','root');await f.fire('agent/created',{agent:fork,source:'startup'});assert.equal(f.table('policies').get('fork'),undefined);assert.equal(f.table('policies').get('fresh'),undefined);});

test('F-66: a new session inside a workspace follows the project pointer and never imports the default',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  f.setGlobal({revision:1,default:defaultValue()});
  await apply(f.ctx);
  // The shared library holds the strategy the project points at.
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,pool:[{...a,purpose:'',note:''}]});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,strategy:{name:'项目策略A',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const strategyId=saved.management.strategies.find(row=>row.name==='项目策略A').id;
  const on=await f.command({action:'scope.save',expectedRevision:saved.scope.libraryRevision,scope:'project',id:strategyId});
  assert.equal(on.kind,undefined,JSON.stringify(on));
  assert.equal(on.scope.projectStrategyId,strategyId);
  // A brand-new session in the same workspace: no default import, the project
  // pointer governs it through the dynamic chain.
  const fresh=f.add('fresh');
  await f.fire('agent/created',{agent:fresh,source:'startup'});
  assert.equal(f.table('policies').get('fresh'),undefined,'no default record is written inside a workspace');
  const freshRead=await f.command({action:'read'},fresh);
  assert.equal(freshRead.effective.source,'project');
  assert.equal(freshRead.effective.strategyName,'项目策略A');
  assert.equal(freshRead.policy.enabled,true);
  // The global default itself stays untouched.
  assert.ok(f.globalGet().default,'the saved default is not cleared');
  // The session may still point at its own strategy of the shared library.
  const pointed=await f.command({action:'scope.save',expectedRevision:freshRead.scope.sessionRevision,scope:'session',id:strategyId},fresh);
  assert.equal(pointed.kind,undefined,JSON.stringify(pointed));
  assert.equal(pointed.scope.sessionStrategyId,strategyId);
  assert.equal(pointed.effective.source,'session');
});

test('F-66: the global template never lands inside a workspace (the shared library is the source)',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  f.setGlobal({revision:1,default:defaultValue()});
  await apply(f.ctx);
  const fresh=f.add('fresh');
  await f.fire('agent/created',{agent:fresh,source:'startup'});
  assert.equal(f.table('policies').get('fresh'),undefined,'the template is not imported inside a workspace');
  const s=await f.command({action:'read'},fresh);
  assert.equal(s.effective.source,'host');
  assert.equal(s.scope.available,true);
  assert.deepEqual(s.management.strategies,[]);
  // The global default itself is untouched and still usable outside.
  assert.ok(f.globalGet().default,'the saved default is not cleared');
  const alone=fixture();
  alone.setGlobal({revision:1,default:defaultValue()});
  await apply(alone.ctx);
  const outside=alone.add('outside');
  await alone.fire('agent/created',{agent:outside,source:'startup'});
  assert.ok(alone.table('policies').get('outside'),'outside a workspace the default imports as before');
});

test('a second startup event does not re-import over session edits',async()=>{const f=fixture();f.setGlobal({revision:1,default:defaultValue()});await apply(f.ctx);const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});const id=f.table('policies').get('fresh').library.strategies[0].id;const saved=await f.command({action:'strategy.save',expectedRevision:0,strategy:{id,name:'改名',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}},fresh);assert.equal(saved.revision,1);await f.fire('agent/created',{agent:fresh,source:'startup'});assert.equal(f.table('policies').get('fresh').revision,1);assert.equal(f.table('policies').get('fresh').library.strategies[0].name,'改名');});

test('new root without a default starts closed with no local limits and reads the live host capacity',async()=>{const f=fixture();await apply(f.ctx);const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});const s=await f.command({action:'read'},fresh);assert.equal(s.policy.enabled,false);assert.equal(s.policy.limitsUnset,true);assert.deepEqual(s.management.strategies,[]);assert.deepEqual(s.management.pool,[]);assert.equal(s.management.limits,null);assert.deepEqual(s.host,{maxDepth:2,maxActive:4,maxActiveKnown:true,namespace:'subagent',revision:7});assert.equal(s.defaultSetting.snapshot,null);assert.equal(s.defaultSetting.hostKnown,true);});

test('imported default limits above the host ceiling stay original and do not block use',async()=>{const f=fixture();f.setGlobal({revision:1,default:defaultValue({limits:{maxDepth:5,maxActive:2}})});await apply(f.ctx);const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});const s=await f.command({action:'read'},fresh);assert.deepEqual(s.management.limits,{maxDepth:5,maxActive:2});assert.equal(s.defaultSetting.conflict.depthOver,true);const r=await f.command({action:'strategy.enable',expectedRevision:0,id:s.management.strategies[0].id},fresh);assert.equal(r.kind,undefined,JSON.stringify(r));assert.equal(r.policy.enabled,true);assert.deepEqual(f.table('policies').get('fresh').library.limits,{maxDepth:5,maxActive:2});});
test('a new root without saved limits can enable and save a strategy using only the Host limits',async()=>{
  const f=fixture();await apply(f.ctx);
  const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});
  const pool=await f.command({action:'pool.save',expectedRevision:0,pool:[{...a,purpose:'',note:''}]},fresh);
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:1,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}},fresh);
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const id=saved.management.strategies[0].id;
  const enabled=await f.command({action:'strategy.enable',expectedRevision:2,id},fresh);
  assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  assert.equal(enabled.policy.enabled,true);
  assert.equal(enabled.policy.limitsUnset,true);
  assert.deepEqual(enabled.management.limits,null);
  assert.equal(enabled.management.active.snapshot.name,'S');
  assert.match(f.contexts[0].text({agent:fresh}),/未附加深度\/存活限制/);
  const resaved=await f.command({action:'strategy.save',expectedRevision:enabled.revision,strategy:{id,name:'S2',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}},fresh);
  assert.equal(resaved.kind,undefined,JSON.stringify(resaved));
  assert.equal(resaved.management.strategies[0].name,'S2');
  assert.equal(resaved.management.active.snapshot.name,'S2');
  assert.deepEqual(resaved.management.limits,null);
  assert.equal(f.table('policies').get('fresh').library.limits,null);
});

test('a default captured without limits still enables the imported strategy without saving limits',async()=>{
  const f=fixture();f.setGlobal({revision:2,default:defaultValue({limits:null})});await apply(f.ctx);
  const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});
  const s=await f.command({action:'read'},fresh);
  assert.equal(s.management.limits,null);
  assert.equal(s.policy.limitsUnset,true);
  const enabled=await f.command({action:'strategy.enable',expectedRevision:0,id:s.management.strategies[0].id},fresh);
  assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  assert.equal(enabled.policy.enabled,true);
  assert.equal(enabled.policy.limitsUnset,true);
  assert.deepEqual(enabled.management.limits,null);
});

test('an unknown Host capacity still blocks enabling with no saved limits',async()=>{
  const f=fixture();f.setSettings('missing');await apply(f.ctx);
  const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});
  await f.command({action:'pool.save',expectedRevision:0,pool:[{...a,purpose:'',note:''}]},fresh);
  const saved=await f.command({action:'strategy.save',expectedRevision:1,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}},fresh);
  const r=await f.command({action:'strategy.enable',expectedRevision:2,id:saved.management.strategies[0].id},fresh);
  assert.equal(r.kind,'error');
  assert.match(r.text,/无法确认宿主并发子智能体数量/);
});

test('default writes use an independent global revision CAS',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);const set=await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:0,id});assert.equal(set.kind,undefined);assert.equal(f.globalGet().revision,1);assert.equal(f.globalGet().default.name,'S');const stale=await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:0,id});assert.equal(stale.kind,'error');assert.match(stale.text,/默认版本冲突/);const cleared=await f.command({action:'default.clear',expectedDefaultRevision:1});assert.equal(cleared.kind,undefined);assert.equal(cleared.defaultSetting.snapshot,null);const again=await f.command({action:'default.clear',expectedDefaultRevision:1});assert.equal(again.kind,'error');});

// F-76: the global record carries a new-session default and a named strategy
// library. Legacy records hold one strategy in `globalStrategy`; every read
// maps them without writing back, and the first write lands the new shape.
const globalStrategyFixture={id:'g1',name:'全局',type:'fixed',models:[{provider:'p',model:'a'}],
  fixedProvider:'p',fixedModel:'a',strategyText:'全局说明',version:2};
const globalSecondFixture={id:'g2',name:'第二条',type:'fixed',models:[{provider:'p',model:'b'}],
  fixedProvider:'p',fixedModel:'b',strategyText:'第二条说明',version:1};
const globalAutoFixture={id:'g1',name:'全局',type:'auto',models:[{provider:'p',model:'a'},{provider:'p',model:'b'}],
  fixedProvider:'',fixedModel:'',strategyText:'按任务选',version:4};
const legacyGlobal=(strategy,revision=4)=>({revision,default:null,globalStrategy:{...strategy}});
const emptyGlobalMeta=(revision=0)=>({enabled:false,activeStrategyId:'',name:'',type:'',version:0,revision});

test('F-76: a legacy global record maps to the library shape on read without writing back',async()=>{
  const f=fixture();await apply(f.ctx);
  f.setGlobal(legacyGlobal(globalAutoFixture,4));
  const before=structuredClone(f.globalGet());
  const read=await f.command({action:'read'});
  assert.equal(read.kind,undefined,JSON.stringify(read));
  assert.deepEqual(f.globalGet(),before,'reading never rewrites a legacy record');
  assert.deepEqual(read.globalStrategy,{...globalAutoFixture,enabled:true});
  assert.deepEqual(read.globalStrategies,[{...globalAutoFixture,enabled:true}]);
  assert.equal(read.globalActiveStrategyId,'g1');
  assert.equal(read.globalEnabled,true);
  assert.equal(read.globalRevision,4);
  assert.deepEqual(read.scope.global,
    {enabled:true,activeStrategyId:'g1',name:'全局',type:'auto',version:4,revision:4});
  assert.equal(read.effective.source,'global');
  assert.equal(read.effective.strategyId,'g1');
  assert.equal(read.effective.strategyVersion,4);
});

test('F-76: an empty, disabled or unreadable global record projects safe empty metadata',async()=>{
  const f=fixture();await apply(f.ctx);
  let read=await f.command({action:'read'});
  assert.equal(read.globalStrategy,null);
  assert.deepEqual(read.globalStrategies,[]);
  assert.equal(read.globalActiveStrategyId,'');
  assert.equal(read.globalEnabled,false);
  assert.equal(read.globalRevision,0);
  assert.deepEqual(read.scope.global,emptyGlobalMeta(0));
  assert.equal(read.effective.source,'host');
  f.setGlobal({revision:5,default:null,globalStrategy:{...globalStrategyFixture,enabled:false}});
  read=await f.command({action:'read'});
  assert.equal(read.globalStrategy.id,'g1','a disabled legacy strategy is still the selected entry');
  assert.equal(read.globalStrategy.enabled,false);
  assert.equal(read.globalEnabled,false);
  assert.equal(read.globalActiveStrategyId,'g1');
  assert.equal(read.scope.global.enabled,false);
  assert.equal(read.effective.source,'host','a disabled legacy layer is not consumed');
  assert.equal(f.contexts[0].text({agent:f.root}),'');
  f.setGlobal({revision:2,default:null,globalStrategy:{...globalStrategyFixture,type:'bogus'}});
  read=await f.command({action:'read'});
  assert.equal(read.kind,undefined,'the snapshot must still answer'+JSON.stringify(read));
  assert.equal(read.globalStrategy,null,'an unreadable legacy record reads as no global layer');
  assert.deepEqual(read.globalStrategies,[]);
  assert.equal(read.globalActiveStrategyId,'');
  assert.equal(read.globalEnabled,false);
  assert.deepEqual(read.scope.global,emptyGlobalMeta(2));
  assert.equal(read.scope.pluginOn,true,'the rest of the scope view is intact');
  assert.equal(read.effective.source,'host');
  assert.equal(f.globalGet().revision,2,'reading never rewrites the record');
});

test('F-76: setting the default migrates a legacy global record once and keeps its strategy',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  f.setGlobal(legacyGlobal(globalStrategyFixture,7));
  const set=await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:7,id});
  assert.equal(set.kind,undefined,JSON.stringify(set));
  const stored=f.globalGet();
  assert.equal(Object.hasOwn(stored,'globalStrategy'),false,'the first write lands the new shape');
  assert.equal(stored.revision,8);
  assert.equal(stored.enabled,true);
  assert.equal(stored.activeStrategyId,'g1');
  assert.deepEqual(stored.strategies,[{...globalStrategyFixture,enabled:true}]);
  assert.equal(stored.default.name,'S');
  assert.equal(stored.default.sourceId,id);
  assert.equal(set.defaultSetting.snapshot.name,'S');
  assert.equal(set.globalStrategy.id,'g1');
  assert.equal(set.globalEnabled,true);
});

test('F-76: clearing the default migrates a legacy record and preserves its strategy',async()=>{
  const f=fixture();await apply(f.ctx);
  f.setGlobal(legacyGlobal(globalStrategyFixture,3));
  const cleared=await f.command({action:'default.clear',expectedDefaultRevision:3});
  assert.equal(cleared.kind,undefined,JSON.stringify(cleared));
  const stored=f.globalGet();
  assert.deepEqual(stored,{revision:4,default:null,enabled:true,activeStrategyId:'g1',
    strategies:[{...globalStrategyFixture,enabled:true}]});
  assert.equal(Object.hasOwn(stored,'globalStrategy'),false);
  assert.equal(cleared.defaultSetting.snapshot,null);
  assert.equal(cleared.globalStrategy.id,'g1');
  assert.equal(cleared.globalEnabled,true);
});

test('F-76: global.strategy.save creates and updates named strategies without selecting them',async()=>{
  const f=fixture();await apply(f.ctx);
  const empty=await f.command({action:'read'});
  assert.equal(empty.globalStrategy,null);
  assert.equal(empty.globalRevision,0);
  const first=await f.command({action:'global.strategy.save',expectedGlobalRevision:0,
    strategy:{...globalStrategyFixture}});
  assert.equal(first.kind,undefined,JSON.stringify(first));
  assert.deepEqual(f.globalGet(),{revision:1,default:null,enabled:false,activeStrategyId:'',
    strategies:[{...globalStrategyFixture,enabled:true}]});
  assert.equal(first.globalStrategy,null,'saving never auto-selects the strategy');
  assert.equal(first.globalActiveStrategyId,'');
  assert.equal(first.globalEnabled,false);
  assert.equal(first.globalRevision,1);
  assert.equal(first.globalStrategies.length,1);
  assert.equal(first.effective.source,'host');
  const second=await f.command({action:'global.strategy.save',expectedGlobalRevision:1,
    strategy:{...globalSecondFixture}});
  assert.equal(second.kind,undefined,JSON.stringify(second));
  assert.equal(second.globalRevision,2);
  assert.equal(second.globalActiveStrategyId,'');
  assert.deepEqual(second.globalStrategies.map(row=>row.id),['g1','g2']);
  const updated=await f.command({action:'global.strategy.save',expectedGlobalRevision:2,
    strategy:{...globalStrategyFixture,name:'全局改名',strategyText:'改过的说明',version:3}});
  assert.equal(updated.kind,undefined,JSON.stringify(updated));
  assert.equal(updated.globalRevision,3);
  assert.equal(updated.globalActiveStrategyId,'','an update never selects either');
  assert.equal(updated.globalEnabled,false);
  assert.deepEqual(updated.globalStrategies.map(row=>row.id),['g1','g2'],'upsert keeps the existing slot');
  assert.equal(updated.globalStrategies[0].name,'全局改名');
  assert.equal(updated.globalStrategies[0].version,3);
  assert.deepEqual(updated.globalStrategies[1],{...globalSecondFixture,enabled:true});
  assert.equal(updated.globalStrategy,null);
  const stored=f.globalGet();
  assert.equal(Object.hasOwn(stored,'globalStrategy'),false);
  assert.deepEqual(stored.strategies,updated.globalStrategies);
  assert.equal(stored.revision,3);
  // only the global record was written: no session or workspace record exists.
  assert.equal(f.table('policies').get('root'),undefined);
  assert.equal([...f.table('pools').entries()].length,0);
  assert.equal(f.table('projects').get(workspaceKey('w')),undefined);
});

test('F-76: global.strategy.save rejects invalid content without side effects',async()=>{
  const f=fixture();await apply(f.ctx);
  for(const strategy of [null,{...globalStrategyFixture,type:'inherit'},{...globalStrategyFixture,type:'bogus'}]){
    const refused=await f.command({action:'global.strategy.save',expectedGlobalRevision:0,strategy});
    assert.equal(refused.kind,'error',JSON.stringify(strategy));
    assert.match(refused.text,/全局策略内容无效/);
  }
  assert.deepEqual(f.globalGet(),{revision:0,default:null},'refused saves leave the record unchanged');
});

test('F-76: saving the active strategy while enabled requires it to run',async()=>{
  const f=fixture();await apply(f.ctx);
  let r=await f.command({action:'global.strategy.save',expectedGlobalRevision:0,
    strategy:{...globalStrategyFixture}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  r=await f.command({action:'global.select',expectedGlobalRevision:1,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  r=await f.command({action:'global.enable',expectedGlobalRevision:2,enabled:true});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalEnabled,true);
  assert.equal(r.effective.source,'global');
  // A runnable active update succeeds while the Host still authorizes it.
  const renamed={...globalStrategyFixture,name:'改名',strategyText:'改过的说明',version:3};
  const updated=await f.command({action:'global.strategy.save',expectedGlobalRevision:3,strategy:renamed});
  assert.equal(updated.kind,undefined,JSON.stringify(updated));
  assert.equal(updated.globalRevision,4);
  assert.equal(updated.globalStrategy.name,'改名');
  assert.equal(updated.globalStrategy.version,3);
  // The Host revokes the model the selected strategy needs.
  f.setRoutes([b]);
  const before=structuredClone(f.globalGet());
  const denied=await f.command({action:'global.strategy.save',expectedGlobalRevision:4,
    strategy:{...renamed,name:'再次改名',version:4}});
  assert.equal(denied.kind,'error');
  assert.match(denied.text,/全局策略引用的模型当前未被宿主授权或不满足固定目标，无法启用/);
  assert.deepEqual(f.globalGet(),before,'a refused active update changes nothing');
  // A strategy that is not selected is not gated by the enabled library.
  const second=await f.command({action:'global.strategy.save',expectedGlobalRevision:4,
    strategy:{...globalSecondFixture,models:[{provider:'p',model:'a'}],
      fixedProvider:'p',fixedModel:'a'}});
  assert.equal(second.kind,undefined,JSON.stringify(second));
  assert.equal(second.globalRevision,5);
  assert.deepEqual(second.globalStrategies.map(row=>row.id),['g1','g2']);
  assert.equal(second.globalStrategies[0].name,'改名','the refused rename was not applied');
});

test('F-76: global.select picks an existing strategy, clears with an empty id and refuses unavailable ones',async()=>{
  const f=fixture();await apply(f.ctx);
  let r=await f.command({action:'global.strategy.save',expectedGlobalRevision:0,
    strategy:{...globalStrategyFixture}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  r=await f.command({action:'global.strategy.save',expectedGlobalRevision:1,
    strategy:{...globalSecondFixture}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  const missing=await f.command({action:'global.select',expectedGlobalRevision:2,id:'missing'});
  assert.equal(missing.kind,'error');
  assert.match(missing.text,/全局策略不存在/);
  assert.equal(f.globalGet().revision,2,'a refused select changes nothing');
  r=await f.command({action:'global.select',expectedGlobalRevision:2,id:'g2'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,3);
  assert.equal(r.globalActiveStrategyId,'g2');
  assert.equal(r.globalStrategy.id,'g2');
  assert.equal(r.globalEnabled,false);
  assert.equal(r.effective.source,'host','a selection alone does not enable the layer');
  // While the library is disabled, an unavailable strategy may still be selected.
  f.setRoutes([a]);
  r=await f.command({action:'global.select',expectedGlobalRevision:3,id:'g2'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,4);
  assert.equal(r.globalActiveStrategyId,'g2');
  // Clearing the selection is allowed as long as the revision matches.
  r=await f.command({action:'global.select',expectedGlobalRevision:4,id:''});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,5);
  assert.equal(r.globalActiveStrategyId,'');
  assert.equal(r.globalStrategy,null);
  assert.equal(r.globalEnabled,false);
  r=await f.command({action:'global.select',expectedGlobalRevision:5,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,6);
  assert.equal(r.globalActiveStrategyId,'g1');
  r=await f.command({action:'global.enable',expectedGlobalRevision:6,enabled:true});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.effective.source,'global');
  assert.equal(r.globalRevision,7);
  // g2 is no longer Host-authorized, so an enabled library refuses it.
  const before=structuredClone(f.globalGet());
  const unavailable=await f.command({action:'global.select',expectedGlobalRevision:7,id:'g2'});
  assert.equal(unavailable.kind,'error');
  assert.match(unavailable.text,/全局策略引用的模型当前未被宿主授权或不满足固定目标，无法启用/);
  assert.deepEqual(f.globalGet(),before,'a refused select changes nothing');
  // g1 is runnable, so re-selecting it is allowed.
  r=await f.command({action:'global.select',expectedGlobalRevision:7,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,8);
  assert.equal(r.globalActiveStrategyId,'g1');
  assert.equal(r.effective.source,'global');
  // Clearing the selection while enabled falls back to the Host.
  r=await f.command({action:'global.select',expectedGlobalRevision:8,id:''});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,9);
  assert.equal(r.globalActiveStrategyId,'');
  assert.equal(r.globalStrategy,null);
  assert.equal(r.globalEnabled,true,'clearing the selection keeps the library switch');
  assert.equal(r.effective.source,'host');
  const noSelection=await f.command({action:'global.select',expectedGlobalRevision:9,id:'g2'});
  assert.equal(noSelection.kind,'error');
  assert.match(noSelection.text,/全局策略引用的模型当前未被宿主授权或不满足固定目标，无法启用/);
  r=await f.command({action:'global.select',expectedGlobalRevision:9,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.effective.source,'global');
  // Restoring the Host authorization makes g2 selectable again.
  f.setRoutes([a,b]);
  r=await f.command({action:'global.select',expectedGlobalRevision:10,id:'g2'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,11);
  assert.equal(r.globalActiveStrategyId,'g2');
  assert.equal(r.globalStrategy.id,'g2');
  assert.equal(r.effective.source,'global');
});

test('F-76: global.enable requires a runnable active strategy and turns the layer on and off',async()=>{
  const f=fixture();await apply(f.ctx);
  let r=await f.command({action:'global.enable',expectedGlobalRevision:0,enabled:true});
  assert.equal(r.kind,'error');
  assert.match(r.text,/请先选择一条可运行的全局策略/);
  assert.deepEqual(f.globalGet(),{revision:0,default:null},'no active strategy: refused enable writes nothing');
  // Turning the switch off is allowed even without a selected strategy.
  r=await f.command({action:'global.enable',expectedGlobalRevision:0,enabled:false});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.deepEqual(f.globalGet(),{revision:1,default:null,enabled:false,activeStrategyId:'',strategies:[]});
  assert.equal(r.globalEnabled,false);
  assert.equal(r.effective.source,'host');
  for(const enabled of ['true',1,null,undefined]){
    const bad=await f.command({action:'global.enable',expectedGlobalRevision:1,enabled});
    assert.equal(bad.kind,'error',JSON.stringify(enabled));
    assert.match(bad.text,/enabled 必须是布尔值/);
  }
  assert.equal(f.globalGet().revision,1,'refused toggles change nothing');
  // Saving and selecting are allowed while the library is off and g1 is unauthorized.
  f.setRoutes([b]);
  r=await f.command({action:'global.strategy.save',expectedGlobalRevision:1,
    strategy:{...globalStrategyFixture}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  r=await f.command({action:'global.select',expectedGlobalRevision:2,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  const before=structuredClone(f.globalGet());
  const denied=await f.command({action:'global.enable',expectedGlobalRevision:3,enabled:true});
  assert.equal(denied.kind,'error');
  assert.match(denied.text,/请先选择一条可运行的全局策略/);
  assert.deepEqual(f.globalGet(),before,'enabling an unrunnable selection changes nothing');
  // Once the Host authorizes the target, enabling turns the layer on.
  f.setRoutes([a,b]);
  r=await f.command({action:'global.enable',expectedGlobalRevision:3,enabled:true});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalEnabled,true);
  assert.equal(r.globalActiveStrategyId,'g1');
  assert.equal(r.globalRevision,4);
  assert.equal(f.globalGet().enabled,true);
  assert.equal(r.effective.source,'global');
  assert.equal(r.effective.revision,4);
  assert.equal(r.effective.strategyId,'g1');
  assert.equal(r.effective.strategyName,'全局');
  assert.equal(r.policy.enabled,true);
  assert.equal(r.policy.mode,'fixed');
  assert.equal(r.management.active.strategyId,'g1');
  assert.match(r.preview,/全局说明/);
  assert.match(f.contexts[0].text({agent:f.root}),/全局说明/);
  // Turning it off keeps the selected strategy and falls back to the Host.
  r=await f.command({action:'global.enable',expectedGlobalRevision:4,enabled:false});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalEnabled,false);
  assert.equal(r.globalActiveStrategyId,'g1');
  assert.equal(r.globalStrategy.id,'g1');
  assert.equal(r.globalRevision,5);
  assert.equal(r.effective.source,'host');
  assert.equal(r.policy.enabled,false);
  assert.equal(f.contexts[0].text({agent:f.root}),'');
});

test('F-76: global.strategy.delete removes one strategy and clears the selection when it was active',async()=>{
  const f=fixture();await apply(f.ctx);
  let r=await f.command({action:'global.strategy.save',expectedGlobalRevision:0,
    strategy:{...globalStrategyFixture}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  r=await f.command({action:'global.strategy.save',expectedGlobalRevision:1,
    strategy:{...globalSecondFixture}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  r=await f.command({action:'global.select',expectedGlobalRevision:2,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  const missing=await f.command({action:'global.strategy.delete',expectedGlobalRevision:3,id:'missing'});
  assert.equal(missing.kind,'error');
  assert.match(missing.text,/全局策略不存在/);
  assert.equal(f.globalGet().revision,3,'a refused delete changes nothing');
  r=await f.command({action:'global.strategy.delete',expectedGlobalRevision:3,id:'g2'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,4);
  assert.deepEqual(r.globalStrategies.map(row=>row.id),['g1']);
  assert.equal(r.globalActiveStrategyId,'g1','deleting another entry keeps the selection');
  assert.equal(r.globalStrategy.id,'g1');
  assert.equal(r.effective.source,'host','the disabled library still falls back to the Host');
  // Deleting the selected entry clears the selection but keeps the switch.
  r=await f.command({action:'global.enable',expectedGlobalRevision:4,enabled:true});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.effective.source,'global');
  r=await f.command({action:'global.strategy.delete',expectedGlobalRevision:5,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.globalRevision,6);
  assert.deepEqual(r.globalStrategies,[]);
  assert.equal(r.globalActiveStrategyId,'');
  assert.equal(r.globalStrategy,null);
  assert.equal(r.globalEnabled,true,'the library switch itself is not rewritten');
  assert.equal(r.effective.source,'host','no selected strategy falls back to the Host');
  assert.deepEqual(f.globalGet(),{revision:6,default:null,enabled:true,activeStrategyId:'',strategies:[]});
  const again=await f.command({action:'global.strategy.delete',expectedGlobalRevision:6,id:'g1'});
  assert.equal(again.kind,'error');
  assert.match(again.text,/全局策略不存在/);
});

test('F-76: global writes reject a stale or invalid revision without side effects',async()=>{
  const f=fixture();await apply(f.ctx);
  f.setGlobal({revision:4,default:null,enabled:true,activeStrategyId:'g1',
    strategies:[{...globalStrategyFixture,enabled:true},{...globalSecondFixture,enabled:true}]});
  const before=structuredClone(f.globalGet());
  const stale=[
    {action:'global.strategy.save',expectedGlobalRevision:3,
      strategy:{...globalStrategyFixture,name:'新名',version:3}},
    {action:'global.strategy.delete',expectedGlobalRevision:3,id:'g1'},
    {action:'global.select',expectedGlobalRevision:3,id:'g2'},
    {action:'global.enable',expectedGlobalRevision:3,enabled:false},
  ];
  for(const request of stale){
    const refused=await f.command(request);
    assert.equal(refused.kind,'error',JSON.stringify(request));
    assert.match(refused.text,/全局策略版本冲突：已在其他位置更新，请刷新后重试/);
    assert.deepEqual(f.globalGet(),before,`${request.action} stale write must not change the record`);
  }
  for(const action of ['global.strategy.save','global.strategy.delete','global.select','global.enable']){
    for(const bad of [-1,1.5,'4',undefined]){
      const fields=action==='global.strategy.save'?{strategy:{...globalStrategyFixture}}
        : action==='global.enable'?{enabled:false}:{id:'g1'};
      const refused=await f.command({action,expectedGlobalRevision:bad,...fields});
      assert.equal(refused.kind,'error',`${action} ${JSON.stringify(bad)}`);
      assert.match(refused.text,/expectedGlobalRevision 无效/);
    }
  }
  assert.deepEqual(f.globalGet(),before,'refused writes leave the record unchanged');
  assert.equal(f.table('policies').get('root'),undefined);
});

test('F-76: global library writes keep the new-session default and never touch session records',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  let r=await f.command({action:'strategy.enable',expectedRevision:3,id});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  r=await f.command({action:'strategy.default',expectedRevision:r.revision,expectedDefaultRevision:0,id});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  const defaultBefore=structuredClone(f.globalGet().default);
  const sessionBefore=structuredClone(f.table('policies').get('root'));
  assert.equal(f.globalGet().revision,1);
  let expected=1;
  r=await f.command({action:'global.strategy.save',expectedGlobalRevision:expected++,
    strategy:{...globalStrategyFixture}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.deepEqual(f.globalGet().default,defaultBefore);
  assert.equal(r.defaultSetting.snapshot.name,'S');
  r=await f.command({action:'global.select',expectedGlobalRevision:expected++,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.deepEqual(f.globalGet().default,defaultBefore);
  assert.equal(r.defaultSetting.snapshot.name,'S');
  r=await f.command({action:'global.enable',expectedGlobalRevision:expected++,enabled:true});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.deepEqual(f.globalGet().default,defaultBefore);
  assert.equal(r.defaultSetting.snapshot.name,'S');
  r=await f.command({action:'global.strategy.save',expectedGlobalRevision:expected++,
    strategy:{...globalStrategyFixture,name:'全局改名',version:3}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.deepEqual(f.globalGet().default,defaultBefore);
  assert.equal(r.defaultSetting.snapshot.name,'S');
  r=await f.command({action:'global.strategy.delete',expectedGlobalRevision:expected++,id:'g1'});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(f.globalGet().revision,expected,'every global write bumps the revision once');
  assert.deepEqual(f.globalGet().default,defaultBefore,'the default survives every global library write');
  assert.equal(r.defaultSetting.snapshot.name,'S');
  assert.deepEqual(f.table('policies').get('root'),sessionBefore,'global writes never touch the session record');
});

test('F-76: an enabled global library with a runnable selected strategy resolves as the global layer',async()=>{
  const f=fixture();await apply(f.ctx);
  f.setGlobal({revision:3,default:null,enabled:true,activeStrategyId:'g1',
    strategies:[{...globalAutoFixture,enabled:true}]});
  let read=await f.command({action:'read'});
  assert.equal(read.kind,undefined,JSON.stringify(read));
  assert.equal(read.effective.source,'global');
  assert.equal(read.effective.revision,3);
  assert.equal(read.effective.strategyVersion,4);
  assert.equal(read.effective.strategyType,'auto');
  assert.equal(read.effective.strategyId,'g1');
  assert.equal(read.effective.strategyName,'全局');
  assert.equal(read.policy.enabled,true);
  assert.equal(read.policy.mode,'auto');
  assert.deepEqual(read.policy.models.map(row=>row.model),['a','b']);
  assert.equal(read.management.active.strategyId,'g1');
  assert.equal(read.management.active.snapshot.name,'全局');
  assert.equal(read.management.active.snapshot.type,'auto');
  assert.equal(read.globalStrategy.strategyText,'按任务选');
  assert.equal(read.globalStrategy.enabled,true);
  assert.match(read.preview,/按任务选/);
  assert.match(f.contexts[0].text({agent:f.root}),/按任务选/);
  // The session's own active strategy still wins over the global layer.
  const saved=await f.command({action:'save',expectedRevision:0,policy:f.p});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  assert.equal(saved.effective.source,'session');
  assert.equal(saved.policy.mode,'auto');
  assert.equal(saved.globalStrategy.id,'g1','the global strategy is still projected');
});

test('F-76: disabled, unselected or revoked global libraries fall back to the Host silently',async()=>{
  const f=fixture();await apply(f.ctx);
  const write=patch=>f.setGlobal({revision:5,default:null,enabled:true,activeStrategyId:'g1',
    strategies:[{...globalStrategyFixture,enabled:true}],...patch});
  write({revision:2,activeStrategyId:''});
  let read=await f.command({action:'read'});
  assert.equal(read.effective.source,'host','enabled but no selected strategy');
  assert.equal(read.policy.enabled,false);
  assert.equal(read.globalEnabled,true);
  assert.equal(read.globalActiveStrategyId,'');
  assert.equal(read.globalStrategy,null);
  write({revision:3,enabled:false});
  read=await f.command({action:'read'});
  assert.equal(read.effective.source,'host','selected but the library is disabled');
  assert.equal(read.globalEnabled,false);
  assert.equal(read.globalStrategy.id,'g1','the selection is still projected');
  write({revision:4});
  read=await f.command({action:'read'});
  assert.equal(read.effective.source,'global');
  // The Host revokes the model the enabled global strategy needs.
  f.setRoutes([b]);
  read=await f.command({action:'read'});
  assert.equal(read.effective.source,'host');
  assert.equal(read.policy.enabled,false);
  assert.equal(read.globalStrategy.id,'g1','a revoke does not rewrite the stored selection');
  assert.equal(read.globalRevision,4);
  assert.equal(f.contexts[0].text({agent:f.root}),'');
  // An active id that names no stored strategy is no layer either.
  f.setRoutes([a,b]);
  write({revision:6,activeStrategyId:'ghost'});
  read=await f.command({action:'read'});
  assert.equal(read.effective.source,'host');
  assert.equal(read.globalStrategy,null);
  assert.equal(read.globalActiveStrategyId,'ghost');
  assert.equal(read.globalEnabled,true);
});

test('F-76: inside a workspace the global layer sits between the project pointer and the Host',async()=>{
  const f=fixture();
  f.setSessionCwd(process.cwd());
  f.setWorkspaces([{id:'w',path:process.cwd(),title:'demo'}]);
  f.setGlobal({revision:6,default:null,enabled:true,activeStrategyId:'g1',
    strategies:[{...globalStrategyFixture,enabled:true}]});
  await apply(f.ctx);
  let read=await f.command({action:'read'});
  assert.equal(read.effective.source,'global');
  assert.equal(read.effective.strategyId,'g1');
  assert.equal(read.effective.revision,6);
  assert.equal(read.scope.libraryRevision,0,'the workspace revision is still reported');
  assert.equal(read.management.editTarget,'session','the panel still edits the session/workspace library');
  assert.equal(read.management.strategies.length,0);
  assert.equal(read.management.pool.length,0);
  // a usable project strategy takes the decision back from the global layer.
  const pool=await f.command({action:'pool.save',expectedRevision:0,expectedPoolRevision:0,
    pool:[a,b].map(route=>({...route,purpose:'',note:''}))});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:pool.revision,
    strategy:{name:'项目',type:'auto',models:[a,b],strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const projectId=saved.management.strategies[0].id;
  const picked=await f.command({action:'scope.pick',scope:'project',expectedRevision:saved.scope.libraryRevision,
    id:projectId});
  assert.equal(picked.kind,undefined,JSON.stringify(picked));
  assert.equal(picked.effective.source,'project');
  assert.equal(picked.effective.strategyId,projectId);
});

test('F-76: the plugin switch off keeps the Host decision even when a global library is stored',async()=>{
  const f=fixture();await apply(f.ctx);
  f.setGlobal({revision:5,default:null,enabled:true,activeStrategyId:'g1',
    strategies:[{...globalStrategyFixture,enabled:true}]});
  const before=structuredClone(f.globalGet());
  const on=await f.command({action:'read'});
  assert.equal(on.effective.source,'global');
  const off=await f.command({action:'plugin.toggle',expectedRevision:0,pluginOn:false});
  assert.equal(off.kind,undefined,JSON.stringify(off));
  assert.equal(off.effective.source,'off');
  assert.equal(off.policy.enabled,false);
  assert.equal(off.globalStrategy.id,'g1','the global strategy is still projected');
  assert.equal(off.globalStrategies.length,1);
  assert.equal(off.globalEnabled,true);
  assert.equal(off.globalRevision,5);
  assert.equal(f.contexts[0].text({agent:f.root}),'');
  assert.equal(f.table('policies').get('root').pluginOn,false);
  assert.deepEqual(f.globalGet(),before,'the off switch writes no global record');
});

test('session revision CAS rejects stale library writes',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);const stale=await f.command({action:'strategy.enable',expectedRevision:1,id});assert.equal(stale.kind,'error');assert.match(stale.text,/版本冲突/);assert.equal((await f.command({action:'read'})).revision,3);});

test('F-66: the pool is the single source — a removed model leaves the strategies in the same write',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  let s=await f.command({action:'strategy.enable',expectedRevision:3,id});assert.equal(s.kind,undefined);
  // Removing the fixed target saves fine: the strategy keeps its row without
  // models, it cannot run any more and the effective content is cleared.
  let r=await f.command({action:'pool.save',expectedRevision:4,pool:[]});
  assert.equal(r.kind,undefined);
  assert.equal(r.management.active,null);
  const stopped=r.management.strategies.find(row=>row.id===id);
  assert.deepEqual(stopped.models,[],'the removed route is dropped from the strategy');
  assert.equal(stopped.fixedProvider,'');
  assert.equal(stopped.fixedModel,'');
  assert.equal(stopped.blocked,true,'a fixed strategy without models is blocked');
  assert.equal(stopped.poolRemovalStop,undefined,'there is no disable marker any more');
  assert.equal(f.table('policies').get('root').library.active,null);
  // The empty model list is the state: the strategy cannot be selected again
  // until the user names a new target.
  r=await f.command({action:'strategy.enable',expectedRevision:5,id});
  assert.equal(r.kind,'error');assert.match(r.text,/至少选择一个模型|没有可用模型/);
  // Saving it again with a new target makes it usable.
  s=await f.command({action:'pool.save',expectedRevision:5,pool:[{...a,purpose:'用途',note:'说明'},{...b,purpose:'备用',note:''}]});
  assert.equal(s.kind,undefined);assert.equal(s.revision,6);
  s=await f.command({action:'strategy.save',expectedRevision:6,strategy:{id,name:'S',type:'fixed',models:[b],fixedProvider:'p',fixedModel:'b',strategyText:''}});
  assert.equal(s.kind,undefined);assert.equal(s.revision,7);
  assert.equal(s.management.strategies.find(row=>row.id===id).blocked,false);
  s=await f.command({action:'strategy.enable',expectedRevision:7,id});
  assert.equal(s.kind,undefined);assert.equal(s.revision,8);
  assert.equal(s.management.active.snapshot.models[0].model,'b');
  assert.equal(s.management.active.snapshot.version,s.management.strategies[0].version);
  // A strategy that is not enabled loses its removed reference too: the pool
  // save never leaves a reference that no longer resolves.
  s=await f.command({action:'strategy.save',expectedRevision:8,strategy:{name:'T',type:'auto',models:[a],strategyText:''}});
  assert.equal(s.kind,undefined);assert.equal(s.revision,9);
  s=await f.command({action:'pool.save',expectedRevision:9,pool:[{...b,purpose:'备用',note:''}]});
  assert.equal(s.kind,undefined);
  const pruned=s.management.strategies.find(row=>row.name==='T');
  assert.deepEqual(pruned.models,[],'the removed reference is pruned');
  assert.equal(pruned.needsAdjust,false,'there is no 「需调整」 state any more');
  r=await f.command({action:'strategy.enable',expectedRevision:10,id:pruned.id});
  assert.equal(r.kind,'error');assert.match(r.text,/至少选择一个模型|没有可用模型/);
  assert.equal(f.table('policies').get('root').library.active.snapshot.models[0].model,'b');
});

test('F-66: an enabled auto strategy narrows when a reference is removed',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'AB',type:'auto',models:[a,b],strategyText:''}});
  assert.equal(saved.kind,undefined);
  let s=await f.command({action:'strategy.enable',expectedRevision:3,id:saved.management.strategies[0].id});
  assert.equal(s.kind,undefined);
  // Removing one reference: the save succeeds, the active snapshot narrows to
  // the remaining candidate and the strategy loses the removed reference.
  s=await f.command({action:'pool.save',expectedRevision:4,pool:[{...a,purpose:'',note:''}]});
  assert.equal(s.kind,undefined);
  assert.equal(s.management.active.snapshot.models.length,1);
  assert.equal(s.management.active.snapshot.models[0].model,'a');
  assert.equal(s.management.active.snapshot.modelsInfo.length,1);
  assert.equal(s.management.strategies[0].models.length,1,'the removed reference is pruned from the strategy');
  assert.equal(s.management.strategies[0].blocked,false);
  assert.equal(s.management.strategies[0].needsAdjust,false);
  // The effective policy the next model call reads is narrowed too.
  assert.deepEqual(f.table('policies').get('root').policy.models.map(row=>row.model),['a']);
  // Removing the last reference leaves the strategy without candidates: it
  // cannot run any more and the effective content is cleared.
  s=await f.command({action:'pool.save',expectedRevision:5,pool:[]});
  assert.equal(s.kind,undefined);
  assert.equal(s.management.active,null);
  assert.deepEqual(s.management.strategies[0].models,[]);
});

// F-59: the panel reports what a pool save did by comparing the two snapshots
// the Host really returns. This runs the real Host write and feeds its own
// before/after snapshots to the panel's helper, so the notice cannot drift
// from the pruned rows the Host produces.
function panelPoolImpacts(before,after){
  const source=readFileSync(new URL('../client.js',import.meta.url),'utf8');
  const start=source.indexOf('// @lez-pure-start');
  const end=source.indexOf('// @lez-pure-end');
  assert.ok(start>0&&end>start,'pure block markers');
  const context=vm.createContext({module:{exports:{}}});
  vm.runInContext(source.slice(start,end)+'\nmodule.exports={poolRemovalImpacts};',context);
  return JSON.parse(JSON.stringify(context.module.exports.poolRemovalImpacts(before,after)));
}
async function poolSaveScenario({strategy,enable=true,nextPool}){
  const f=fixture();await apply(f.ctx);
  await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  const pool=await f.command({action:'pool.save',expectedRevision:1,pool:[a,b].map(route=>({...route,purpose:'',note:''}))});
  assert.equal(pool.kind,undefined,JSON.stringify(pool));
  const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  const id=saved.management.strategies.find(row=>row.name===strategy.name).id;
  if(enable){
    const enabled=await f.command({action:'strategy.enable',expectedRevision:3,id});
    assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  }
  const before=await f.command({action:'read'});
  const after=await f.command({action:'pool.save',expectedRevision:enable?4:3,pool:nextPool.map(route=>({...route,purpose:'',note:''}))});
  assert.equal(after.kind,undefined,JSON.stringify(after));
  return {before,after};
}

test('F-59: the panel reads the impact of a pool save from the real Host snapshots',async()=>{
  // 1. The fixed target left the pool: the Host prunes the row in the same
  // write (no model, no target, `blocked`) and clears the effective content.
  const stopped=await poolSaveScenario({
    strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''},
    nextPool:[b],
  });
  const stoppedRow=stopped.after.management.strategies[0];
  assert.deepEqual(stoppedRow.models,[],'the removed route is gone from the after row');
  assert.equal(stoppedRow.fixedProvider,'');
  assert.equal(stoppedRow.blocked,true);
  assert.equal(stoppedRow.poolRemovalStop,undefined,'the Host never writes a disable marker');
  assert.deepEqual(panelPoolImpacts(stopped.before,stopped.after),{affected:[{name:'S',blocked:true}],total:1});
  // 2. An auto strategy narrows to the remaining candidate.
  const narrowed=await poolSaveScenario({
    strategy:{name:'AB',type:'auto',models:[a,b],fixedProvider:'',fixedModel:'',strategyText:''},
    nextPool:[a],
  });
  assert.deepEqual(narrowed.after.management.strategies[0].models.map(row=>row.model),['a']);
  assert.equal(narrowed.after.management.strategies[0].blocked,false);
  assert.deepEqual(panelPoolImpacts(narrowed.before,narrowed.after),{affected:[{name:'AB',blocked:false}],total:1});
  // 3. A removed model no strategy referenced is no impact.
  const untouched=await poolSaveScenario({
    strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''},
    nextPool:[a],
  });
  assert.equal(untouched.after.management.strategies[0].blocked,false);
  assert.deepEqual(panelPoolImpacts(untouched.before,untouched.after),{affected:[],total:0});
});

test('pool.sync revalidates without removing anything and reports pending references',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'AB',type:'auto',models:[a,b],fixedProvider:'',fixedModel:'',strategyText:''}});assert.equal(saved.kind,undefined);let s=await f.command({action:'pool.sync',expectedRevision:3});assert.equal(s.revision,3);assert.equal(s.management.pool.length,2);f.setRoutes([a]);s=await f.command({action:'pool.sync',expectedRevision:3});assert.equal(s.kind,undefined);assert.equal(s.revision,3);assert.deepEqual(s.management.pool.map(item=>item.model),['a','b']);assert.deepEqual(s.management.strategies[0].models.map(item=>item.model),['a','b']);assert.equal(s.management.strategies[0].version,1);assert.equal(s.management.strategies[0].needsAdjust,false);assert.equal(s.management.strategies[0].pendingRecovery,true);assert.equal(f.table('policies').get('root').revision,3);const candidates=s.candidates.find(row=>row.model==='b');assert.equal(candidates.authorized,false);f.setRoutes([a,b]);s=await f.command({action:'pool.sync',expectedRevision:3});assert.equal(s.revision,3);assert.equal(s.management.strategies[0].pendingRecovery,false);});

test('pool.sync leaves legacy strategies and policy models untouched',async()=>{const f=fixture();await apply(f.ctx);const legacy={...defaults(2,[a,b]),enabled:false,mode:'fixed',fixedProvider:'p',fixedModel:'a',models:[{...a,scenarios:'',limitations:'',cost:'unknown',speed:'unknown',source:'unverified'},{...b,scenarios:'',limitations:'',cost:'unknown',speed:'unknown',source:'unverified'}],maxDepth:1,maxActive:2};await f.table('policies').put('root',{revision:2,policy:legacy});await apply(f.ctx);const before=await f.command({action:'read'});assert.equal(before.management.explicit,false);await f.command({action:'pool.save',expectedRevision:2,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});f.setRoutes([a]);const s=await f.command({action:'pool.sync',expectedRevision:3});assert.equal(s.kind,undefined);assert.equal(s.revision,3);assert.deepEqual(s.management.pool.map(item=>item.model),['a','b']);const strategy=s.management.strategies[0];assert.equal(strategy.type,'fixed');assert.deepEqual(strategy.models.map(item=>item.model),['a','b']);assert.equal(strategy.version,1);assert.equal(strategy.pendingRecovery,true);const stored=f.table('policies').get('root');assert.equal(stored.library.legacyPolicy.models.length,2);});

test('pool.sync never writes, even with an enabled strategy, and keeps its access rules',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);await f.command({action:'pool.save',expectedRevision:3,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});await f.command({action:'strategy.enable',expectedRevision:4,id});f.setRoutes([b]);let r=await f.command({action:'pool.sync',expectedRevision:5});assert.equal(r.kind,undefined);assert.equal(r.revision,5);assert.deepEqual(r.management.pool.map(item=>item.model),['a','b']);assert.equal(r.management.strategies.find(row=>row.id===id).pendingRecovery,true);assert.deepEqual(f.table('policies').get('root').library.active.snapshot.models.map(item=>item.model),['a']);r=await f.command({action:'pool.sync',expectedRevision:5,extra:true});assert.equal(r.kind,'error');assert.match(r.text,/未知字段/);const child=f.add('cc','root');r=await f.command({action:'pool.sync',expectedRevision:5},child);assert.equal(r.kind,'error');assert.match(r.text,/子会话|继承/);f.setInitiator(f.root);r=await f.command({action:'pool.sync',expectedRevision:5});assert.equal(r.kind,'error');assert.match(r.text,/用户操作/);});

test('saving the enabled strategy updates the next policy read and preview at once',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  await f.command({action:'pool.save',expectedRevision:4,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  let s=await f.command({action:'strategy.save',expectedRevision:5,strategy:{id,name:'S2',type:'auto',models:[a,b],strategyText:'保存即生效说明'}});
  assert.equal(s.kind,undefined);assert.equal(s.revision,6);
  assert.equal(s.policy.mode,'auto');assert.equal(s.policy.strategyText,'保存即生效说明');
  assert.deepEqual(s.policy.models.map(row=>row.model),['a','b']);
  assert.equal(s.management.strategies[0].version,2);
  assert.equal(s.management.active.snapshot.name,'S2');
  assert.equal(s.management.active.snapshot.version,2);
  assert.match(s.preview,/保存即生效说明/);
  assert.match(f.contexts[0].text({agent:f.root}),/保存即生效说明/);
  // Saving the same content again is a no-op: no revision and no version bump.
  s=await f.command({action:'strategy.save',expectedRevision:6,strategy:{id,name:'S2',type:'auto',models:[a,b],strategyText:'保存即生效说明'}});
  assert.equal(s.revision,6);assert.equal(s.management.strategies[0].version,2);
  assert.equal(s.management.active.snapshot.version,2);
});

test('enable checks host authorization, availability and pool references',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);f.setRoutes([b]);let r=await f.command({action:'strategy.enable',expectedRevision:3,id});assert.equal(r.kind,'error');assert.match(r.text,/未获/);f.setRoutes([a,b]);f.ctx.llm.resolveModelInfo=async(p,m)=>{if(m==='a')throw new Error('down');return {provider:p,id:m,name:m};};r=await f.command({action:'strategy.enable',expectedRevision:3,id});assert.equal(r.kind,'error');assert.match(r.text,/不可用/);});

test('limits are session-wide, accept depth 0, and shrink without switching strategy',async()=>{const f=fixture();await apply(f.ctx);await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:0,maxActive:1}});await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});const id=saved.management.strategies[0].id;let s=await f.command({action:'strategy.enable',expectedRevision:3,id});assert.equal(s.policy.maxDepth,0);assert.match(f.contexts[0].text({agent:f.root}),/最大绝对深度=0/);s=await f.command({action:'strategy.save',expectedRevision:4,strategy:{name:'T',type:'auto',models:[a,b],strategyText:'选择'}});assert.equal(s.management.limits.maxDepth,0);assert.equal(s.management.limits.maxActive,1);assert.equal(f.table('policies').get('root').policy.maxDepth,0);});

test('a host ceiling shrink keeps the saved value and the active snapshot usable',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'limits.save',expectedRevision:3,limits:{maxDepth:2,maxActive:2}});
  await f.command({action:'strategy.enable',expectedRevision:4,id});
  f.ctx.subagents.resolveMaxDepth=()=>1;
  let s=await f.command({action:'read'});
  assert.equal(s.policy.enabled,true);
  assert.ok(s.diagnostics.some(text=>/超出宿主深度上限/.test(text)));
  const applied=await f.command({action:'strategy.save',expectedRevision:5,strategy:{id,name:'S2',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(applied.kind,undefined,JSON.stringify(applied));
  s=await f.command({action:'read'});
  assert.equal(s.policy.enabled,true);
  assert.equal(s.management.active.snapshot.name,'S2');
});
test('closing disables the plugin policy but keeps library, runs and existing leases',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);await f.command({action:'strategy.enable',expectedRevision:3,id});const child=f.add('c','root');await f.fire('agent/created',{agent:child,source:'startup'});let s=await f.command({action:'close'});assert.equal(s.kind,'error');s=await f.command({action:'strategy.close',expectedRevision:4});assert.equal(s.kind,undefined);assert.equal(s.policy.enabled,false);assert.equal(s.management.strategies.length,1);assert.equal(s.management.limits.maxDepth,1);assert.equal(s.runs.length,1);assert.equal(f.contexts[0].text({agent:f.root}),'');assert.deepEqual(f.events.get('llm/stream')[0]({sessionId:'c',...a},()=>['ok']),['ok']);assert.throws(()=>f.events.get('llm/stream')[0]({sessionId:'c',...b},()=>[]),/授权|偏离/);await assert.rejects(f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple',...a},{agent:f.root,signal:new AbortController().signal}),/未启用/);
  assert.equal(f.started.length,0,'a disabled policy starts no activation');
});

test('active or default-source strategies cannot be deleted',async()=>{
  const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  let r=await f.command({action:'strategy.delete',expectedRevision:4,id});
  assert.equal(r.kind,'error');assert.match(r.text,/先关闭/);
  await f.command({action:'strategy.close',expectedRevision:4});
  await f.command({action:'strategy.default',expectedRevision:5,expectedDefaultRevision:0,id});
  r=await f.command({action:'strategy.delete',expectedRevision:5,id});
  assert.equal(r.kind,'error');assert.match(r.text,/新会话默认/);
  const blocked=await f.command({action:'read'});
  assert.equal(blocked.management.strategies.length,1);
  assert.equal(blocked.defaultSetting.snapshot.name,'S');
  assert.equal(f.globalGet().default.sourceId,id);
  assert.equal(f.table('policies').get('root').revision,5);
  await f.command({action:'default.clear',expectedDefaultRevision:1});
  r=await f.command({action:'strategy.delete',expectedRevision:5,id});
  assert.equal(r.kind,undefined);
  assert.equal(r.management.strategies.length,0);
  assert.equal(r.defaultSetting.snapshot,null);
});

test('execution records keep the strategy name and version that were active',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f,{name:'执行版'});await f.command({action:'strategy.enable',expectedRevision:3,id});const child=f.add('c','root');await f.fire('agent/created',{agent:child,source:'startup'});let s=await f.command({action:'read'});assert.equal(s.runs[0].strategyId,id);assert.equal(s.runs[0].strategyName,'执行版');assert.equal(s.runs[0].strategyVersion,1);await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'新名字',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});s=await f.command({action:'read'});assert.equal(s.runs[0].strategyName,'执行版');assert.equal(s.runs[0].strategyVersion,1);});

test('mutations reject unknown actions, unknown fields, oversized input and invalid ids',async()=>{const f=fixture();await apply(f.ctx);let r=await f.command({action:'nope'});assert.equal(r.kind,'error');assert.match(r.text,/未知 action/);r=await f.command({action:'strategy.apply',expectedRevision:0,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});assert.equal(r.kind,'error');assert.match(r.text,/未知 action/);r=await f.command({action:'read',extra:true});assert.equal(r.kind,'error');assert.match(r.text,/未知字段/);r=await f.command({action:'save',expectedRevision:0,policy:f.p,extra:true});assert.equal(r.kind,'error');assert.match(r.text,/未知字段/);r=await f.command({action:'read',pad:'x'.repeat(41000)});assert.equal(r.kind,'error');assert.match(r.text,/过长/);r=await f.command({action:'strategy.delete',expectedRevision:0,id:'x'.repeat(121)});assert.equal(r.kind,'error');assert.match(r.text,/id 无效/);});

test('every new mutation also rejects model-initiated commands',async()=>{const f=fixture();await apply(f.ctx);await setupLibrary(f);f.setInitiator(f.root);for(const request of [{action:'limits.save',expectedRevision:3,limits:{maxDepth:1,maxActive:2}},{action:'strategy.close',expectedRevision:3},{action:'pool.save',expectedRevision:3,pool:[]},{action:'default.clear',expectedDefaultRevision:0},{action:'scope.pick',expectedRevision:3,scope:'session',id:'x'}]){const r=await f.command(request);assert.equal(r.kind,'error',JSON.stringify(request));assert.match(r.text,/用户操作/);}});

test('strategy names are unique and stale revisions never overwrite',async()=>{const f=fixture();await apply(f.ctx);await setupLibrary(f);let r=await f.command({action:'strategy.save',expectedRevision:3,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});assert.equal(r.kind,'error');assert.match(r.text,/同名/);assert.equal(f.table('policies').get('root').revision,3);});

test('a legacy reset on an explicit library closes instead of deleting saved strategies',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);await f.command({action:'strategy.enable',expectedRevision:3,id});const reset=await f.command({action:'reset',expectedRevision:4});assert.equal(reset.kind,undefined);assert.equal(reset.policy.enabled,false);assert.equal(reset.management.strategies.length,1);assert.equal(reset.management.strategies[0].name,'S');});

test('a failed storage write leaves no split policy/library state',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);f.failNextPut();let r=await f.command({action:'limits.save',expectedRevision:3,limits:{maxDepth:0,maxActive:1}});assert.equal(r.kind,'error');assert.match(r.text,/disk full/);let s=await f.command({action:'read'});assert.equal(s.revision,3);assert.deepEqual(s.management.limits,{maxDepth:1,maxActive:2});assert.equal(s.management.active,null);f.failNextPut();r=await f.command({action:'strategy.enable',expectedRevision:3,id});assert.equal(r.kind,'error');s=await f.command({action:'read'});assert.equal(s.revision,3);assert.equal(s.policy.enabled,false);assert.equal(s.management.active,null);assert.equal(s.management.strategies[0].name,'S');});

test('default initialization respects the user-only mutation boundary',async()=>{const f=fixture();f.setGlobal({revision:1,default:defaultValue()});await apply(f.ctx);const fresh=f.add('fresh');f.setInitiator(f.root);await f.fire('agent/created',{agent:fresh,source:'startup'});assert.equal(f.table('policies').get('fresh'),undefined);f.setInitiator(undefined);await f.fire('agent/created',{agent:fresh,source:'startup'});assert.ok(f.table('policies').get('fresh'));});

test('an unreadable stored library is reported and never overwritten',async()=>{const f=fixture();await f.table('policies').put('root',{revision:5,policy:f.p,library:{version:99}});await apply(f.ctx);const s=await f.command({action:'read'});assert.equal(s.revision,5);assert.ok(s.diagnostics.some(text=>/无法读取/.test(text)));const r=await f.command({action:'limits.save',expectedRevision:5,limits:{maxDepth:1,maxActive:2}});assert.equal(r.kind,'error');assert.match(r.text,/无法读取/);assert.deepEqual(f.table('policies').get('root').library,{version:99});});

test('renaming a strategy or editing pool notes does not rewrite the saved default',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:0,id});await f.command({action:'pool.note',expectedRevision:3,provider:'p',model:'a',purpose:'新用途',note:'新说明'});await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'改名后',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});const s=await f.command({action:'read'});assert.equal(s.defaultSetting.snapshot.name,'S');assert.equal(s.defaultSetting.snapshot.sourceName,'S');assert.equal(s.defaultSetting.snapshot.modelsInfo[0].purpose,'');assert.equal(s.defaultSetting.snapshot.modelsInfo[0].note,'');assert.equal(s.management.strategies[0].name,'改名后');});

test('an old disabled inherit save closes a library without converting or deleting it',async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);await f.command({action:'strategy.enable',expectedRevision:3,id});const saved=await f.command({action:'save',expectedRevision:4,policy:{...defaults(2,[a,b]),enabled:false,mode:'inherit',maxActive:2}});assert.equal(saved.kind,undefined);assert.equal(saved.policy.enabled,false);assert.equal(saved.management.active,null);assert.equal(saved.management.strategies.length,1);assert.equal(saved.management.strategies[0].type,'fixed');});

test('materializing a legacy policy for limits keeps its preset and model notes until an explicit apply',async()=>{const f=fixture();const legacy={...defaults(2,[a]),enabled:true,mode:'auto',preset:'quality',strategyText:'旧原则',maxDepth:2,maxActive:3};legacy.models[0]={...legacy.models[0],scenarios:'场景',limitations:'限制',cost:'low',speed:'fast',source:'user'};await f.table('policies').put('root',{revision:1,policy:legacy});await apply(f.ctx);const saved=await f.command({action:'limits.save',expectedRevision:1,limits:{maxDepth:1,maxActive:2}});assert.equal(saved.kind,undefined);assert.equal(saved.policy.mode,'auto');assert.equal(saved.policy.preset,'quality');assert.equal(saved.policy.maxDepth,1);assert.equal(saved.policy.models[0].cost,'low');assert.equal(saved.policy.models[0].speed,'fast');assert.equal(saved.policy.models[0].source,'user');assert.equal(saved.policy.models[0].scenarios,'场景');assert.match(f.contexts[0].text({agent:f.root}),/质量/);});

test('limits.save keeps the shape gate and the live re-read, and follows the Host ceiling',async()=>{
  const f=fixture();await apply(f.ctx);
  // A saved value above the Host ceiling is kept: admission clamps to the Host.
  let s=await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:5}});
  assert.equal(s.kind,undefined,JSON.stringify(s));assert.equal(s.management.limits.maxActive,5);
  f.setHostActive(64);
  s=await f.command({action:'limits.save',expectedRevision:1,limits:{maxDepth:1,maxActive:32}});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.equal(s.host.maxActive,64);assert.equal(s.host.maxActiveKnown,true);assert.equal(s.management.limits.maxActive,32);
  const r=await f.command({action:'limits.save',expectedRevision:2,limits:{maxDepth:1,maxActive:33}});
  assert.equal(r.kind,'error');assert.match(r.text,/1–32/);
  // A later ordinary settings update is reflected without any cache.
  f.setHostActive(16);
  s=await f.command({action:'limits.save',expectedRevision:2,limits:{maxDepth:1,maxActive:16}});
  assert.equal(s.kind,undefined,JSON.stringify(s));assert.equal(s.host.maxActive,16);assert.equal(s.management.limits.maxActive,16);
});
test('host tightening keeps the saved value and allows new enable/save of the enabled strategy',async()=>{
  const f=fixture();f.setHostActive(8);await apply(f.ctx);
  await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:5}});
  await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  const id=saved.management.strategies[0].id;
  f.setHostActive(4);
  let r=await f.command({action:'strategy.enable',expectedRevision:3,id});
  assert.equal(r.kind,undefined,JSON.stringify(r));assert.equal(r.policy.enabled,true);assert.equal(r.policy.maxActive,5);
  let s=await f.command({action:'read'});
  assert.deepEqual(s.management.limits,{maxDepth:1,maxActive:5});
  assert.ok(s.diagnostics.some(text=>/超出宿主并发子智能体数量 4/.test(text)));
  // A save under the tightened Host still works: the value is kept, admission clamps.
  r=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'S2',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  s=await f.command({action:'read'});
  assert.equal(s.policy.enabled,true);
  assert.equal(s.management.active.snapshot.name,'S2');
});
test('unknown or ambiguous Host capacity rejects limits/enable/saving the enabled strategy and never reads base or user',async()=>{
  const modes=[
    ['missing','missing'],
    ['throw','throw'],
    ['none',[]],
    ['duplicate',[descriptor(4),descriptor(4)]],
    ['invalid-zero',[descriptor(0)]],
    ['invalid-fraction',[descriptor(1.5)]],
    ['invalid-string',[descriptor('4')]],
    ['invalid-null',[descriptor(null)]],
    // The real descriptor ns is the profile's local entry id
    // (`include:subagent`); it must be accepted. A bare or foreign row id is not.
    ['bare-ns',[{...descriptor(4),ns:'other:subagent'}]],
    ['non-live',[{...descriptor(4),applies:'base'}]],
    ['other-ns',[{ns:'other',applies:'live',value:{maxActiveSubagents:4}}]],
    ['include-subagent',[{...descriptor(4),ns:'include:subagent'}]],
    ['base-user-only',[{ns:'subagent',applies:'live',value:{},base:{maxActiveSubagents:4},user:{maxActiveSubagents:4}}]],
  ];
  for(const [label,value] of modes){
    const f=fixture();f.setHostActive(8);await apply(f.ctx);
    const {id}=await setupLibrary(f);
    f.setSettings(value);
    if(label==='include-subagent'){
      // The real ns: the capacity read succeeds and the write is accepted.
      const s=await f.command({action:'limits.save',expectedRevision:3,limits:{maxDepth:1,maxActive:2}});
      assert.equal(s.kind,undefined,`${label}: limits.save ${JSON.stringify(s)}`);
      assert.equal(s.host.maxActive,4);
      continue;
    }
    let r=await f.command({action:'limits.save',expectedRevision:3,limits:{maxDepth:1,maxActive:2}});
    assert.equal(r.kind,'error',`${label}: limits.save`);assert.match(r.text,/无法确认宿主/,'limits.save '+label);
    r=await f.command({action:'strategy.enable',expectedRevision:3,id});
    assert.equal(r.kind,'error',`${label}: enable`);assert.match(r.text,/无法确认宿主/,'enable '+label);
    let s=await f.command({action:'read'});
    assert.equal(s.host.maxActive,null,label);assert.equal(s.host.maxActiveKnown,false,label);assert.equal(s.policy.enabled,false,label);
    assert.equal(f.table('policies').get('root').revision,3,label);
    // Saving the enabled strategy also needs the live Host value: establish the
    // strategy under a known value, then lose the capacity read.
    f.setSettings(descriptor(8));
    s=await f.command({action:'strategy.enable',expectedRevision:3,id});
    assert.equal(s.kind,undefined,`${label}: pre-enable ${JSON.stringify(s)}`);
    const stored=structuredClone(f.table('policies').get('root'));
    f.setSettings(value);
    // A genuine edit keeps this save behind the live capacity gate; identical
    // content would be a no-op and is not expected to fail here.
    r=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'S2',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
    assert.equal(r.kind,'error',`${label}: strategy.save`);assert.match(r.text,/无法确认宿主/,'strategy.save '+label);
    assert.deepEqual(f.table('policies').get('root'),stored,label);
    s=await f.command({action:'read'});
    assert.equal(s.policy.enabled,true,label);assert.equal(s.management.active.snapshot.name,'S',label);
  }
});

test('local admission narrows to the live host capacity and is sampled per admission',async()=>{
  const f=fixture();f.setHostActive(8);await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxActive:8}});
  f.setHostActive(1);
  const c=f.add('c','root');await f.fire('agent/created',{agent:c,source:'startup'});
  const d=f.add('d','root');await assert.rejects(f.fire('agent/created',{agent:d,source:'startup'}),/已达 1/);
});

test('old save entry follows the live host capacity instead of refusing it',async()=>{
  const f=fixture();f.setHostActive(8);await apply(f.ctx);
  await setupLibrary(f);
  f.setHostActive(4);
  const r=await f.command({action:'save',expectedRevision:3,policy:{...defaults(2,[a]),enabled:true,mode:'fixed',fixedProvider:'p',fixedModel:'a',maxActive:5}});
  assert.equal(r.kind,undefined,JSON.stringify(r));assert.equal(r.policy.enabled,true);assert.equal(r.policy.maxActive,5);
});
test('disabled old save obeys the unknown gate and no longer refuses an over-ceiling value',async()=>{
  const f=fixture();f.setHostActive(8);await apply(f.ctx);
  await setupLibrary(f);
  f.setHostActive(4);
  let r=await f.command({action:'save',expectedRevision:3,policy:{...defaults(2,[a,b]),enabled:false,mode:'inherit',maxActive:5}});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  f.setHostActive(8);
  f.setSettings('missing');
  r=await f.command({action:'save',expectedRevision:4,policy:{...defaults(2,[a,b]),enabled:false,mode:'inherit',maxActive:2}});
  assert.equal(r.kind,'error');assert.match(r.text,/无法确认宿主/);
  assert.equal(f.table('policies').get('root').revision,4);
});
test('old save keeps a v1 multi-candidate fixed policy readable in the new library',async()=>{
  const f=fixture();f.setHostActive(8);await apply(f.ctx);
  await setupLibrary(f);
  const saved=await f.command({action:'save',expectedRevision:3,policy:{...defaults(2,[a,b]),enabled:true,mode:'fixed',fixedProvider:'p',fixedModel:'b',maxActive:2}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  assert.equal(saved.revision,4);assert.equal(saved.policy.enabled,true);assert.equal(saved.policy.mode,'fixed');assert.equal(saved.policy.fixedModel,'b');
  assert.deepEqual(saved.policy.models.map(route=>route.model),['a','b']);
  assert.equal(saved.management.strategies.length,2);
  const legacy=saved.management.strategies.find(row=>row.name==='会话策略');
  assert.equal(legacy.legacy,true);assert.equal(legacy.models.length,2);assert.equal(legacy.fixedModel,'b');
  assert.equal(saved.management.active.snapshot.legacy,true);assert.equal(saved.management.active.snapshot.models.length,2);
  const read=await f.command({action:'read'});
  assert.equal(read.revision,4);
  assert.equal(read.management.explicit,true);
  assert.ok(!read.diagnostics.some(text=>/无法读取/.test(text)));
});

test('disabled old save cannot add an unavailable model to the pool',async()=>{
  const f=fixture();f.setHostActive(8);await apply(f.ctx);
  await setupLibrary(f);
  f.ctx.llm.resolveModelInfo=async(p,m)=>{if(m==='b')throw new Error('down');return {provider:p,id:m,name:m};};
  const r=await f.command({action:'save',expectedRevision:3,policy:{...defaults(2,[b]),enabled:false,mode:'auto',maxActive:2}});
  assert.equal(r.kind,'error');assert.match(r.text,/不可用/);
  assert.equal(f.table('policies').get('root').revision,3);
  assert.deepEqual(f.table('policies').get('root').library.pool.map(entry=>entry.model),['a']);
});

test('legacy multi-candidate fixed survives materialize, read, pool.note and limits.save until its enabled strategy is saved',async()=>{
  const f=fixture();f.setHostActive(8);
  const legacy={...defaults(2,[a,b]),enabled:true,mode:'fixed',fixedProvider:'p',fixedModel:'b',preset:'quality',strategyText:'旧固定说明',maxDepth:2,maxActive:3};
  legacy.models[0]={...legacy.models[0],scenarios:'场景A',limitations:'限制A',cost:'low',speed:'fast',source:'user'};
  legacy.models[1]={...legacy.models[1],scenarios:'场景B',limitations:'限制B',cost:'high',speed:'slow',source:'tested'};
  await f.table('policies').put('root',{revision:1,policy:legacy});
  await apply(f.ctx);
  let s=await f.command({action:'read'});
  assert.equal(s.management.explicit,false);assert.equal(s.management.active.snapshot.models.length,2);assert.equal(s.management.active.snapshot.fixedModel,'b');
  s=await f.command({action:'limits.save',expectedRevision:1,limits:{maxDepth:1,maxActive:2}});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.equal(s.management.explicit,true);
  assert.equal(s.management.strategies[0].legacy,true);assert.equal(s.management.strategies[0].models.length,2);assert.equal(s.management.strategies[0].fixedModel,'b');
  assert.equal(s.policy.preset,'quality');assert.equal(s.policy.strategyText,'旧固定说明');assert.equal(s.policy.fixedModel,'b');
  assert.equal(s.policy.models[0].cost,'low');assert.equal(s.policy.models[0].source,'user');assert.equal(s.policy.models[1].cost,'high');assert.equal(s.policy.models[1].source,'tested');
  assert.equal(s.management.active.snapshot.strategyText,'旧固定说明');assert.equal(s.management.active.snapshot.models.length,2);
  s=await f.command({action:'pool.note',expectedRevision:2,provider:'p',model:'a',purpose:'新用途',note:'新说明'});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  // The legacy policy copy still drives the effective preset until the enabled
  // strategy itself is saved, but pooled descriptions now reach the effective
  // policy at once: only scenarios/limitations follow the pool, every other
  // legacy field (preset, strategyText, fixed target, cost/speed/source) stays.
  assert.equal(s.policy.preset,'quality');assert.equal(s.policy.strategyText,'旧固定说明');assert.equal(s.policy.fixedModel,'b');
  assert.equal(s.policy.models[0].cost,'low');assert.equal(s.policy.models[0].speed,'fast');assert.equal(s.policy.models[0].source,'user');
  assert.equal(s.policy.models[0].scenarios,'新用途');
  assert.equal(s.policy.models[0].limitations,'新说明');
  assert.equal(s.policy.models[1].scenarios,'场景B');assert.equal(s.policy.models[1].limitations,'限制B');
  assert.equal(s.policy.models[1].cost,'high');assert.equal(s.policy.models[1].source,'tested');
  assert.match(s.preview,/新用途/);assert.match(s.preview,/新说明/);
  assert.match(f.contexts[0].text({agent:f.root}),/新说明/);
  assert.equal(s.management.active.snapshot.modelsInfo.find(row=>row.model==='a').purpose,'新用途');
  assert.equal(s.management.active.snapshot.modelsInfo.find(row=>row.model==='a').note,'新说明');
  const legacyId=s.management.strategies[0].id;
  const saved=await f.command({action:'strategy.save',expectedRevision:3,strategy:{id:legacyId,name:'旧版会话策略',type:'fixed',models:[b],fixedProvider:'p',fixedModel:'b',strategyText:''}});
  assert.equal(saved.kind,undefined,JSON.stringify(saved));
  // Saving the enabled legacy strategy converts it and takes effect at once.
  assert.equal(saved.policy.preset,'custom');assert.equal(saved.policy.fixedModel,'b');assert.equal(saved.policy.models.length,1);
  assert.equal(saved.policy.strategyText,'');
  assert.equal(saved.management.active.snapshot.models.length,1);
  assert.equal(saved.management.strategies[0].legacy,undefined);
  assert.equal(saved.management.strategies[0].version,2);
  assert.equal(saved.management.active.snapshot.version,2);
  // Repeating the same save is a no-op.
  s=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id:legacyId,name:'旧版会话策略',type:'fixed',models:[b],fixedProvider:'p',fixedModel:'b',strategyText:''}});
  assert.equal(s.kind,undefined,JSON.stringify(s));assert.equal(s.revision,4);
  assert.equal(s.management.strategies[0].version,2);
});

test('pool.save descriptions reach the effective legacy policy before its strategy is saved',async()=>{
  const f=fixture();f.setHostActive(8);
  const legacy={...defaults(2,[a]),enabled:true,mode:'auto',preset:'quality',strategyText:'旧自选说明',maxDepth:2,maxActive:3};
  legacy.models[0]={...legacy.models[0],scenarios:'旧场景',limitations:'旧限制',cost:'medium',speed:'fast',source:'tested'};
  await f.table('policies').put('root',{revision:1,policy:legacy});
  await apply(f.ctx);
  const limits=await f.command({action:'limits.save',expectedRevision:1,limits:{maxDepth:1,maxActive:2}});
  assert.equal(limits.kind,undefined,JSON.stringify(limits));
  const s=await f.command({action:'pool.save',expectedRevision:2,pool:[{...a,purpose:'池新用途',note:'池新说明'}]});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.equal(s.management.explicit,true);
  assert.equal(s.policy.mode,'auto');assert.equal(s.policy.preset,'quality');assert.equal(s.policy.strategyText,'旧自选说明');
  assert.equal(s.policy.models[0].scenarios,'池新用途');
  assert.equal(s.policy.models[0].limitations,'池新说明');
  assert.equal(s.policy.models[0].cost,'medium');assert.equal(s.policy.models[0].speed,'fast');assert.equal(s.policy.models[0].source,'tested');
  assert.match(s.preview,/池新说明/);
  assert.equal(s.management.active.snapshot.modelsInfo[0].purpose,'池新用途');
});

test('saving a strategy that is not enabled leaves the active content untouched',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  const before=await f.command({action:'read'});
  const s=await f.command({action:'strategy.save',expectedRevision:4,strategy:{name:'T',type:'auto',models:[a],strategyText:'另一个策略'}});
  assert.equal(s.kind,undefined);assert.equal(s.revision,5);
  assert.equal(s.management.strategies.find(row=>row.name==='T').version,1);
  assert.deepEqual(s.management.active,before.management.active);
  assert.deepEqual(s.policy,before.policy);
  assert.match(s.preview,/v5/);
});

test('F-66: a strategy may not keep a reference outside the pool',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'T',type:'auto',models:[a],strategyText:''}});
  assert.equal(saved.kind,undefined);
  const row=saved.management.strategies[0];
  // The removed reference is pruned in the same write, so nothing is stale any more.
  const pooled=await f.command({action:'pool.save',expectedRevision:3,pool:[{...b,purpose:'',note:''}]});
  assert.equal(pooled.kind,undefined);
  assert.deepEqual(pooled.management.strategies[0].models,[]);
  assert.equal(pooled.management.strategies[0].needsAdjust,false);
  // A save that names a model outside the pool is refused: the pool is the
  // single source and a saved reference is never exempt.
  const changed=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id:row.id,name:'T2',type:'auto',models:[a],strategyText:'改'}});
  assert.equal(changed.kind,'error');
  assert.match(changed.text,/不在会话池/);
  assert.equal(f.table('policies').get('root').library.strategies[0].name,'T');
});

test('a failed save of the enabled strategy leaves the stored state untouched',async()=>{
  const setup=async()=>{const f=fixture();await apply(f.ctx);const {id}=await setupLibrary(f);await f.command({action:'strategy.enable',expectedRevision:3,id});return {f,id};};
  const check=async(f,request)=>{const stored=structuredClone(f.table('policies').get('root'));const r=await f.command(request);assert.equal(r.kind,'error');assert.deepEqual(f.table('policies').get('root'),stored);return r;};
  // Each case submits a genuinely different strategy (name or models): an
  // identical re-save is a no-op before the live gates, not a failure.
  { // a referenced route left the pool
    const {f,id}=await setup();
    const r=await check(f,{action:'strategy.save',expectedRevision:4,strategy:{id,name:'S',type:'fixed',models:[b],fixedProvider:'p',fixedModel:'b',strategyText:''}});
    assert.match(r.text,/不在会话池/);
  }
  { // the host revoked authorization
    const {f,id}=await setup();f.setRoutes([b]);
    const r=await check(f,{action:'strategy.save',expectedRevision:4,strategy:{id,name:'S2',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
    assert.match(r.text,/未获/);
  }
  { // the route is currently unavailable
    const {f,id}=await setup();
    f.ctx.llm.resolveModelInfo=async(p,m)=>{if(m==='a')throw new Error('down');return {provider:p,id:m,name:m};};
    const r=await check(f,{action:'strategy.save',expectedRevision:4,strategy:{id,name:'S2',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
    assert.match(r.text,/不可用/);
  }
  { // a strategy with no usable model left
    const {f,id}=await setup();
    const r=await check(f,{action:'strategy.save',expectedRevision:4,strategy:{id,name:'S2',type:'fixed',models:[],fixedProvider:'',fixedModel:'',strategyText:''}});
    assert.match(r.text,/至少选择一个模型/);
  }
});

test('saving the enabled strategy reconciles a stored snapshot version with the strategy version',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  // Simulate a library written by the old save-without-apply flow: the strategy
  // version advanced while the active snapshot kept the older version.
  const stored=f.table('policies').get('root');
  stored.library.strategies[0].version=4;
  let s=await f.command({action:'read'});
  assert.equal(s.management.strategies[0].version,4);
  assert.equal(s.management.active.snapshot.version,1);
  s=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(s.kind,undefined);assert.equal(s.revision,5);
  assert.equal(s.management.strategies[0].version,4);
  assert.equal(s.management.active.snapshot.version,4);
});

test('an unchanged save of the enabled strategy precedes the live Host gates, while version alignment keeps them',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  f.setSettings('missing');
  // Identical content with an already aligned snapshot version writes nothing, so
  // an unreadable live capacity must not turn it into an error.
  let s=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.equal(s.revision,4);
  assert.equal(s.management.strategies[0].version,1);
  assert.equal(s.management.active.snapshot.version,1);
  // Older data with a lagging snapshot version still needs one alignment write and
  // stays behind the same live validation.
  const stored=f.table('policies').get('root');
  stored.library.strategies[0].version=4;
  const before=structuredClone(f.table('policies').get('root'));
  let r=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(r.kind,'error');assert.match(r.text,/无法确认宿主/);
  assert.deepEqual(f.table('policies').get('root'),before);
  assert.equal((await f.command({action:'read'})).management.active.snapshot.version,1);
  f.setHostActive(8);
  s=await f.command({action:'strategy.save',expectedRevision:4,strategy:{id,name:'S',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(s.kind,undefined,JSON.stringify(s));
  assert.equal(s.revision,5);
  assert.equal(s.management.strategies[0].version,4);
  assert.equal(s.management.active.snapshot.version,4);
});

test('pool notes saved while a strategy is enabled reach the next model call',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  const s=await f.command({action:'pool.note',expectedRevision:4,provider:'p',model:'a',purpose:'新用途',note:'新说明'});
  assert.equal(s.kind,undefined);assert.equal(s.revision,5);
  assert.equal(s.management.strategies[0].version,1);
  assert.equal(s.management.active.snapshot.version,1);
  assert.equal(s.management.active.snapshot.modelsInfo[0].name,'a');
  assert.equal(s.management.active.snapshot.modelsInfo[0].purpose,'新用途');
  assert.equal(s.management.active.snapshot.modelsInfo[0].note,'新说明');
  assert.match(s.preview,/新说明/);
  assert.match(f.contexts[0].text({agent:f.root}),/新用途/);
});

test('pool save refreshes the active snapshot descriptions without changing the strategy version',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  const s=await f.command({action:'pool.save',expectedRevision:4,pool:[{...a,purpose:'池用途',note:'池说明'}]});
  assert.equal(s.kind,undefined);
  assert.equal(s.management.strategies[0].version,1);
  assert.equal(s.management.active.snapshot.version,1);
  assert.equal(s.management.active.snapshot.modelsInfo[0].purpose,'池用途');
  assert.equal(s.management.active.snapshot.modelsInfo[0].note,'池说明');
  assert.match(s.preview,/池说明/);
});

test('pool.sync leaves the active snapshot and its descriptions untouched',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f);
  await f.command({action:'pool.save',expectedRevision:3,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  await f.command({action:'strategy.enable',expectedRevision:4,id});
  // Descriptions reach the active snapshot only through pool.save/pool.note;
  // a sync writes nothing, so neither the snapshot nor its content changes.
  const stored=f.table('policies').get('root');
  stored.library.pool[0].purpose='同步用途';stored.library.pool[0].note='同步说明';
  const s=await f.command({action:'pool.sync',expectedRevision:5});
  assert.equal(s.kind,undefined);assert.equal(s.revision,5);
  // The active snapshot keeps exactly what was captured: a sync does not
  // refresh descriptions and does not touch the enabled content.
  assert.equal(s.management.active.snapshot.modelsInfo[0].purpose,'');
  assert.deepEqual(s.management.active.snapshot.models.map(item=>item.model),['a']);
  assert.deepEqual(f.table('policies').get('root').library.active.snapshot.models.map(item=>item.model),['a']);
});

test('saving session limits updates the next policy and preview without re-enabling',async()=>{
  const f=fixture();await apply(f.ctx);
  const {id}=await setupLibrary(f); // limits {maxDepth:1,maxActive:2}
  await f.command({action:'strategy.enable',expectedRevision:3,id});
  const s=await f.command({action:'limits.save',expectedRevision:4,limits:{maxDepth:0,maxActive:3}});
  assert.equal(s.kind,undefined);assert.equal(s.revision,5);
  assert.equal(s.management.strategies[0].version,1);
  assert.equal(s.management.active.snapshot.version,1);
  assert.equal(s.policy.maxDepth,0);assert.equal(s.policy.maxActive,3);
  assert.match(s.preview,/最大绝对深度=0/);
  assert.match(s.preview,/本地存活上限=3/);
  assert.match(f.contexts[0].text({agent:f.root}),/最大绝对深度=0/);
});

test('model candidates and pool rows carry the Host reasoning metadata',async()=>{
  const f=fixture();
  f.ctx.llm.resolveModelInfo=async(p,m)=>({provider:p,id:m,name:`${m}-name`,
    reasoning:{efforts:[{id:'quick',name:'快速'},{id:'deep',name:'深入'}],defaultEffort:'deep'}});
  await apply(f.ctx);
  await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  const saved=await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const candidate=saved.candidates.find(row=>row.model==='a');
  assert.deepEqual(candidate.reasoning,{efforts:[{id:'quick',name:'快速'},{id:'deep',name:'深入'}],defaultEffort:'deep'});
  assert.deepEqual(saved.management.pool.find(row=>row.model==='b').reasoning,candidate.reasoning);
  const enabled=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'R',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  const id=enabled.management.strategies[0].id;
  const active=await f.command({action:'strategy.enable',expectedRevision:3,id});
  assert.deepEqual(active.candidates.find(row=>row.model==='a').reasoning,candidate.reasoning);
  assert.deepEqual(active.management.pool.find(row=>row.model==='a').reasoning,candidate.reasoning);
  // Thinking levels are Host metadata only: never copied into the saved snapshot.
  assert.equal('reasoning' in active.management.active.snapshot.modelsInfo[0],false);
});

test('reasoning metadata is sanitized and never hardcoded',async()=>{
  const f=fixture();
  f.ctx.llm.resolveModelInfo=async(p,m)=>({provider:p,id:m,name:m,
    reasoning:{efforts:[{id:' low ',name:' 低 '},{id:'',name:'空'},{id:'high'},{id:'low',name:'重复'},{id:'x'.repeat(90),name:'过长'}],defaultEffort:'bogus'}});
  await apply(f.ctx);
  let row=(await f.command({action:'read'})).candidates.find(item=>item.model==='a');
  assert.deepEqual(row.reasoning,{efforts:[{id:'low',name:'低'},{id:'high',name:'high'}],defaultEffort:''});
  f.ctx.llm.resolveModelInfo=async(p,m)=>({provider:p,id:m,name:m});
  row=(await f.command({action:'read'})).candidates.find(item=>item.model==='a');
  assert.deepEqual(row.reasoning,{efforts:[],defaultEffort:''});
  f.ctx.llm.resolveModelInfo=async()=>{throw new Error('down');};
  row=(await f.command({action:'read'})).candidates.find(item=>item.model==='a');
  assert.equal(row.available,false);
  assert.deepEqual(row.reasoning,{efforts:[],defaultEffort:''});
});

test('new fixed multi-model strategies remain rejected',async()=>{
  const f=fixture();await apply(f.ctx);await setupLibrary(f);
  const r=await f.command({action:'strategy.save',expectedRevision:3,strategy:{name:'多模型',type:'fixed',models:[a,b],fixedProvider:'p',fixedModel:'a',strategyText:''}});
  assert.equal(r.kind,'error');assert.match(r.text,/固定模型策略只能选择一个模型/);
  assert.equal(f.table('policies').get('root').library.strategies.length,1);
});

test('default conflict distinguishes a known conflict from unknown Host capacity',async()=>{
  const f=fixture();f.setHostActive(4);f.setGlobal({revision:1,default:defaultValue({limits:{maxDepth:1,maxActive:5}})});
  await apply(f.ctx);
  let s=await f.command({action:'read'});
  assert.equal(s.defaultSetting.hostKnown,true);
  assert.equal(s.defaultSetting.conflict.activeOver,true);
  assert.equal(s.defaultSetting.conflict.maxActive,4);
  f.setSettings('missing');
  s=await f.command({action:'read'});
  assert.equal(s.defaultSetting.hostKnown,false);
  assert.equal(s.defaultSetting.conflict,null);
  assert.deepEqual(s.management.limits,null);
  assert.equal(s.policy.enabled,false);
});

test('snapshot carries the package version and repository as additive fields only when readable',async()=>{
  const read=()=>JSON.stringify({version:'9.9.9',repository:{type:'git',url:'git+https://github.com/ChenMuDX/dsh-subagent-model-policy.git'}});
  assert.deepEqual(readPackageMeta(read),{version:'9.9.9',repository:'https://github.com/ChenMuDX/dsh-subagent-model-policy'});
  assert.deepEqual(readPackageMeta(()=>JSON.stringify({version:'0.1.0',repository:'git@github.com:a/b.git'})),{version:'0.1.0',repository:'https://github.com/a/b'});
  // A non-GitHub repository has no panel link, and the version still travels.
  assert.deepEqual(readPackageMeta(()=>JSON.stringify({version:'1.2.3',repository:{url:'https://example.com/x/y'}})),{version:'1.2.3'});
  // Unreadable or malformed package.json omits both fields instead of guessing.
  assert.deepEqual(readPackageMeta(()=>{throw new Error('ENOENT: no such file');}),{});
  assert.deepEqual(readPackageMeta(()=>'not json'),{});
  assert.deepEqual(readPackageMeta(()=>JSON.stringify({name:'no-metadata'})),{});
  const readable=fixture();
  await applyWithPackageMeta(readable.ctx,readPackageMeta(read));
  const s=await readable.command({action:'read'});
  assert.equal(s.version,'9.9.9');
  assert.equal(s.repository,'https://github.com/ChenMuDX/dsh-subagent-model-policy');
  assert.equal(s.sessionId,'root');
  assert.equal(s.policy.enabled,false);
  const unreadable=fixture();
  await applyWithPackageMeta(unreadable.ctx,readPackageMeta(()=>{throw new Error('EACCES');}));
  const t=await unreadable.command({action:'read'});
  assert.equal('version' in t,false);
  assert.equal('repository' in t,false);
  assert.equal(t.sessionId,'root');
  assert.equal(t.policy.enabled,false);
});

test('a new root imports only the default routes the Host still authorizes',async()=>{
  const f=fixture();
  f.setRoutes([a]);
  f.setGlobal({revision:4,default:defaultValue({type:'auto',fixedProvider:'',fixedModel:'',models:[a,b],
    modelsInfo:[{provider:'p',model:'a',name:'A',purpose:'',note:''},{provider:'p',model:'b',name:'B',purpose:'',note:''}]})});
  await apply(f.ctx);
  const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});
  const stored=f.table('policies').get('fresh');
  assert.deepEqual(stored.library.pool.map(item=>item.model),['a']);
  assert.deepEqual(stored.library.strategies[0].models.map(route=>route.model),['a']);
  assert.deepEqual(stored.library.initialized,{at:stored.library.initialized.at,defaultRevision:4,source:'default',
    skipped:[{provider:'p',model:'b',name:'B',reason:'unauthorized'}]});
  const s=await f.command({action:'read'},fresh);
  assert.deepEqual(s.management.initialized.skipped,[{provider:'p',model:'b',name:'B',reason:'unauthorized'}]);
  assert.deepEqual(s.defaultSetting.modelConflict,{unauthorized:[{provider:'p',model:'b',name:'B'}],unavailable:[]});
  // The revoked route never joins the session candidates.
  assert.deepEqual(s.candidates.map(row=>row.model),['a']);
  // The remaining authorized route can still be enabled.
  const enabled=await f.command({action:'strategy.enable',expectedRevision:0,id:s.management.strategies[0].id},fresh);
  assert.equal(enabled.kind,undefined,JSON.stringify(enabled));
  assert.equal(enabled.policy.enabled,true);
});

test('a new root imports no strategy or pool when the fixed default target is unauthorized',async()=>{
  const f=fixture();
  f.setRoutes([b]);
  f.setGlobal({revision:2,default:defaultValue()});
  await apply(f.ctx);
  const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});
  const stored=f.table('policies').get('fresh');
  assert.deepEqual(stored.library.strategies,[]);
  assert.deepEqual(stored.library.pool,[]);
  // Saved limits are still copied: they are independent of model authorization.
  assert.deepEqual(stored.library.limits,{maxDepth:1,maxActive:2});
  assert.deepEqual(stored.library.initialized.skipped,[{provider:'p',model:'a',name:'A',reason:'fixed-target-unauthorized'}]);
  const s=await f.command({action:'read'},fresh);
  assert.deepEqual(s.management.strategies,[]);
  assert.equal(s.policy.enabled,false);
  assert.deepEqual(s.defaultSetting.modelConflict,{unauthorized:[{provider:'p',model:'a',name:'A'}],unavailable:[]});
  assert.deepEqual(s.candidates.map(row=>row.model),['b']);
});

test('a disabled Host selection imports the default exactly as recorded',async()=>{
  const f=fixture();
  f.setEnabled(false);
  f.setGlobal({revision:1,default:defaultValue()});
  await apply(f.ctx);
  const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});
  const stored=f.table('policies').get('fresh');
  assert.equal(stored.library.strategies.length,1);
  assert.deepEqual(stored.library.pool.map(item=>item.model),['a']);
  assert.deepEqual(stored.library.initialized,{at:stored.library.initialized.at,defaultRevision:1,source:'default'});
  const s=await f.command({action:'read'},fresh);
  assert.equal(s.defaultSetting.modelConflict,null);
  // The imported pool still shows as a session candidate, but not as authorized.
  assert.deepEqual(s.candidates.map(row=>row.model),['a']);
  assert.equal(s.candidates[0].authorized,false);
});

test('the default model conflict separates revoked routes from unavailable ones',async()=>{
  const f=fixture();
  f.ctx.llm.resolveModelInfo=async(p,m)=>{if(m==='b')throw new Error('down');return {provider:p,id:m,name:`${m}-name`};};
  f.setGlobal({revision:1,default:defaultValue({type:'auto',fixedProvider:'',fixedModel:'',models:[a,b],
    modelsInfo:[{provider:'p',model:'a',name:'A',purpose:'',note:''},{provider:'p',model:'b',name:'B',purpose:'',note:''}]})});
  await apply(f.ctx);
  const fresh=f.add('fresh');await f.fire('agent/created',{agent:fresh,source:'startup'});
  const s=await f.command({action:'read'},fresh);
  assert.deepEqual(s.defaultSetting.modelConflict,{unauthorized:[],unavailable:[{provider:'p',model:'b',name:'B'}]});
  // Both routes are authorized, so both stay imported and both stay candidates.
  assert.deepEqual(s.management.pool.map(item=>item.model),['a','b']);
  assert.deepEqual(s.candidates.map(row=>row.model),['a','b']);
  assert.equal(s.candidates.find(row=>row.model==='b').available,false);
});

test('setDefault rejects a revoked strategy and accepts it once the Host re-authorizes it',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'B',type:'auto',models:[b],strategyText:''}});
  const id=saved.management.strategies[0].id;
  f.setRoutes([a]);
  let r=await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:0,id});
  assert.equal(r.kind,'error');assert.match(r.text,/未获当前宿主授权：p\/b/);
  assert.equal(f.globalGet().default,null);
  f.setRoutes([a,b]);
  r=await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:0,id});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.deepEqual(r.defaultSetting.snapshot.models.map(route=>route.model),['b']);
  assert.deepEqual(r.defaultSetting.modelConflict,{unauthorized:[],unavailable:[]});
  // Availability is transient and never blocks capturing a default: the panel
  // reports the unavailable route instead.
  f.ctx.llm.resolveModelInfo=async(p,m)=>{if(m==='b')throw new Error('down');return {provider:p,id:m,name:m};};
  r=await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:1,id});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.deepEqual(r.defaultSetting.modelConflict,{unauthorized:[],unavailable:[{provider:'p',model:'b',name:'b'}]});
  // A disabled Host selection has no live list to check against: the previous
  // behaviour is preserved and no model conflict is computed.
  f.setEnabled(false);
  r=await f.command({action:'strategy.default',expectedRevision:3,expectedDefaultRevision:2,id});
  assert.equal(r.kind,undefined,JSON.stringify(r));
  assert.equal(r.defaultSetting.modelConflict,null);
});

test('setDefault always rejects a strategy whose routes left the session pool',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:2}});
  await f.command({action:'pool.save',expectedRevision:1,pool:[{...a,purpose:'',note:''},{...b,purpose:'',note:''}]});
  const saved=await f.command({action:'strategy.save',expectedRevision:2,strategy:{name:'B',type:'auto',models:[b],strategyText:''}});
  const id=saved.management.strategies[0].id;
  const removed=await f.command({action:'pool.save',expectedRevision:3,pool:[{...a,purpose:'',note:''}]});
  assert.equal(removed.kind,undefined,JSON.stringify(removed));
  const r=await f.command({action:'strategy.default',expectedRevision:4,expectedDefaultRevision:0,id});
  assert.equal(r.kind,'error');
  assert.match(r.text,/没有可用模型/);
  assert.equal(f.globalGet().default,null);
});

test('a seed session cannot widen its default beyond the live host authorization',async()=>{
  const f=fixture();
  // The Host authorizes every Session from its live list, so the boundary a
  // seeded session must respect is that live list, not a frozen snapshot.
  f.setRoutes([a]);
  const id='seed-root';
  f.add(id);
  f.sessions.get(id).header.isSeeded=true;
  f.table('policies').put(id,{revision:0,policy:f.p,library:{
    version:1,
    strategies:[{id:'s1',name:'B',type:'auto',models:[b],fixedProvider:'',fixedModel:'',strategyText:'',version:1}],
    pool:[{provider:'p',model:'a',purpose:'',note:''},{provider:'p',model:'b',purpose:'',note:''}],
    limits:{maxDepth:1,maxActive:2},active:null,initialized:null,
  }});
  await apply(f.ctx);
  // Route b is in the pool but not in the live list. Saving a global default
  // that uses it from this session must be refused.
  const r=await f.command({action:'strategy.default',expectedRevision:0,expectedDefaultRevision:0,id:'s1'},f.live.get(id));
  assert.equal(r.kind,'error');assert.match(r.text,/未获当前宿主授权：p\/b/);
  assert.equal(f.globalGet().default,null);
});

// ADR-024: a fork-style child keeps the parent's route, so nothing was selected and the
// auto subset (which constrains selection) does not apply; spawn children and explicit
// route changes keep the original admission semantics.
test('auto admits a fork side ask that only inherits the parent route',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,models:[{...f.p.models[1]}]}});
  const c=f.add('c','root');f.setChildDescriptor('c',{provider:'fork',label:'Side Question Expert'});
  await f.fire('agent/created',{agent:c,source:'startup'});
  const s=await f.command({action:'read'});
  assert.equal(s.runs[0].entry,'native-inherit');
  assert.match(s.runs[0].reason,/继承父模型/);
  const stream=f.events.get('llm/stream')[0];
  assert.deepEqual(stream({sessionId:'c',...a},()=>['ok']),['ok']);
  assert.throws(()=>stream({sessionId:'c',...b},()=>[]),/偏离继承的父模型/);
});
test('spawn child inheriting the parent route still needs the subset',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,models:[{...f.p.models[1]}]}});
  const c=f.add('c','root');f.setChildDescriptor('c',{provider:'spawn'});
  await assert.rejects(f.fire('agent/created',{agent:c,source:'startup'}),/delegate_with_policy/);
  assert.equal(f.started.length,0,'a refused admission starts no activation');
});
test('fork child that changes the route is still rejected',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,models:[{...f.p.models[1]}]}});
  const c=f.add('c','root');c.options={provider:'p',model:'c'};f.setChildDescriptor('c',{provider:'fork'});
  await assert.rejects(f.fire('agent/created',{agent:c,source:'startup'}),/delegate_with_policy/);
  assert.equal(f.started.length,0,'a refused admission starts no activation');
});
test('inheriting fork admission still respects local capacity',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,models:[{...f.p.models[1]}],maxActive:1}});
  const c=f.add('c','root');f.setChildDescriptor('c',{provider:'fork'});await f.fire('agent/created',{agent:c,source:'startup'});
  const d=f.add('d','root');f.setChildDescriptor('d',{provider:'fork'});
  await assert.rejects(f.fire('agent/created',{agent:d,source:'startup'}),/本地并发子智能体/);
});

test('PR #1: child limits, invalid project scope and stale writes are refused', async()=>{
  const f=fixture();
  await apply(f.ctx);
  const child=f.add('limit-child','root');
  const blocked=await f.command({action:'limits.save',expectedRevision:0,limits:{maxDepth:1,maxActive:1}},child);
  assert.match(blocked.text,/子会话/);
  assert.equal((await f.command({action:'scope.effective',expectedRevision:0,effective:'project'})).kind,'error');
  const stale=await f.command({action:'save',expectedRevision:99,policy:f.p});
  assert.equal(JSON.parse(stale.text).code,'conflict');
});

test('PR #1: modern projection handle takes precedence and preserves evidence identity', async()=>{
  const f=fixture();
  const old=f.ctx.sessionProjections.stateOf;
  f.ctx.sessionProjections.register=async()=>({stateOf:s=>s.evidence});
  f.ctx.sessionProjections.stateOf=(s,k)=>{assert.notEqual(k,'lezSubagentEvidence');return old(s,k);};
  await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:f.p});
  const child=f.add('projection-child','root');
  await f.fire('agent/created',{agent:child,source:'startup'});
  f.sessions.get(child.id).evidence={requested:a,actual:b};
  const view=await f.command({action:'read'});
  assert.equal(view.runs[0].evidenceKind,'actual');
  assert.equal(view.runs[0].actualModel,'b');
});

test('PR #4: a stale write answers with the stable conflict code and keeps the stored content',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:f.p});
  const r=await f.command({action:'save',expectedRevision:0,policy:f.p});
  assert.equal(r.kind,'error');
  // The panel reads a stable fact, not a sentence: the answer carries a code.
  const body=JSON.parse(r.text);
  assert.equal(body.code,'conflict');
  assert.ok(typeof body.message==='string'&&body.message.length>0);
  // The refused write changed nothing.
  assert.equal((await f.command({action:'read'})).revision,1);
});

test('PR #4: the routing judge is bounded in the task and in the answer',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxActive:2,routingDefault:b}});
  // The task is cut before it is sent: a long prompt never reaches the model.
  f.setJudge('{"provider":"p","model":"a"}');
  const out=await f.tools.get('delegate_with_policy').execute({prompt:'x'.repeat(12000),description:'test',reason:'simple'},{agent:f.root,signal:new AbortController().signal});
  assert.equal(out.model,'a');
  const asked=JSON.parse(f.judgeCalls[0].messages[0].content[0].text);
  assert.equal(asked.task.length,8000);
  // An answer longer than the read bound is not used: the default model takes over.
  f.setJudge('{"provider":"p","model":"a"}'+' '.repeat(5000));
  const fallback=await f.tools.get('delegate_with_policy').execute({prompt:'task2',description:'test2',reason:'simple'},{agent:f.root,signal:new AbortController().signal});
  assert.equal(fallback.routingSource,'default');
});

test('PR #4: a cancelled delegation is refused and never reaches the routing model',async()=>{
  const f=fixture();await apply(f.ctx);
  await f.command({action:'save',expectedRevision:0,policy:{...f.p,maxActive:2,routingDefault:b}});
  f.setJudge('{"provider":"p","model":"a"}');
  const controller=new AbortController();
  controller.abort();
  await assert.rejects(f.tools.get('delegate_with_policy').execute({prompt:'task',description:'test',reason:'simple'},{agent:f.root,signal:controller.signal}));
  // The cancelled call never reached the routing model.
  assert.equal(f.judgeCalls.length,0);
  assert.equal(f.started.length,0,'a cancelled delegation starts no activation');
});

test('PR #4: a cancelled command is refused before the action runs',async()=>{
  const f=fixture();await apply(f.ctx);
  const controller=new AbortController();
  controller.abort();
  // The removed `signal` argument of the pool preview was never read: the
  // command boundary refuses a cancelled call before the action starts, so the
  // preview cannot answer a cancelled request.
  const r=await f.commands.get('subagent-policy').handler({agent:f.root,rawInput:JSON.stringify({action:'pool.preview',expectedRevision:0,expectedPoolRevision:0,pool:[]}),signal:controller.signal});
  assert.equal(r.kind,'error');
  assert.equal(f.table('policies').get('root'),undefined);
});

test('PR #4: the snapshot the Host produces passes the panel guard',async()=>{
  // The panel guard lives in the browser module. It is extracted the same way
  // the client test extracts it, so the guard is checked as it ships.
  const source=readFileSync(new URL('../client.js',import.meta.url),'utf8');
  const start=source.indexOf('// @lez-pure-start'), end=source.indexOf('// @lez-pure-end');
  assert.ok(start>0&&end>start,'pure block markers');
  const context=vm.createContext({module:{exports:{}}});
  vm.runInContext(source.slice(start,end)+'\nmodule.exports = {assertSnapshotShape};',context);
  const {assertSnapshotShape}=context.module.exports;

  const f=fixture();await apply(f.ctx);
  const empty=await f.command({action:'read'});
  assert.equal(empty.canEdit,true);
  assert.equal(empty.policy.enabled,false);
  assert.equal(empty.runs.length,0);
  assert.doesNotThrow(()=>assertSnapshotShape(empty,f.root.id));

  const saved=await f.command({action:'save',expectedRevision:0,policy:f.p});
  assert.equal(saved.policy?.enabled,true,JSON.stringify(saved));
  f.setJudge(JSON.stringify(a));
  const delegated=await f.tools.get('delegate_with_policy').execute(
    {prompt:'task',description:'snapshot fixture',reason:'contract check'},
    {agent:f.root,signal:new AbortController().signal},
  );
  const used=await f.command({action:'read'});
  assert.ok(used.management.strategies.length>0);
  assert.ok(used.management.pool.length>0);
  assert.equal(used.runs.length,1);
  assert.equal(used.runs[0].id,delegated.subagentId);
  assert.equal(used.runs[0].requestedModel,a.model);
  assert.doesNotThrow(()=>assertSnapshotShape(used,'root'),'the used snapshot is accepted');
  // Every field the panel reads must be present in the Host snapshot.
  const read=['sessionId','revision','canEdit','preview','policy','effective','candidates','host','scope','management','defaultSetting','runs','diagnostics','coverage'];
  for(const key of read) assert.ok(key in used,`the Host snapshot carries ${key}`);
  // A session the panel is not showing is still refused.
  assert.throws(()=>assertSnapshotShape(used,'other'),(error)=>error.code==='staleResponse');
});

test('PR #4: every declared command action accepts its own fields and rejects the extra field',async()=>{
  const draft={name:'Fixed',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''};
  const noWorkspace=/宿主未提供工作区服务，项目级不可用/;
  const missing=/策略不存在：missing/;
  // A numeric outcome is the expected snapshot revision; a regex is a specific business refusal.
  const cases={
    read:[{},0],
    save:[{},1], // the fixture supplies the legacy policy below
    reset:[{},1],
    'strategy.save':[{strategy:draft},/引用的模型不在会话池/],
    'strategy.enable':[{id:'missing'},missing],
    'strategy.delete':[{id:'missing'},missing],
    'strategy.close':[{},/当前没有启用中的策略/],
    'pool.save':[{pool:[]},1],
    'pool.note':[{...a,purpose:'test',note:''},1],
    'pool.sync':[{},0],
    'pool.preset':[b,/该模型没有匹配的默认能力卡/],
    'pool.preview':[{pool:[]},{narrowed:[],blocked:[]}],
    'limits.save':[{limits:{maxDepth:1,maxActive:1}},1],
    'scope.save':[{scope:'project',id:'missing'},noWorkspace],
    'scope.pick':[{scope:'project',id:'missing'},noWorkspace],
    'scope.effective':[{effective:'project'},noWorkspace],
    'plugin.toggle':[{pluginOn:false},1],
    'strategy.default':[{expectedDefaultRevision:0,id:'missing'},missing],
    'default.clear':[{expectedDefaultRevision:0},0],
    'global.strategy.save':[{expectedGlobalRevision:0,
      strategy:{id:'g1',name:'全局',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',
        strategyText:'',version:1}},0],
    'global.strategy.delete':[{expectedGlobalRevision:0,id:'missing'},/全局策略不存在/],
    'global.select':[{expectedGlobalRevision:0,id:''},0],
    'global.enable':[{expectedGlobalRevision:0,enabled:false},0],
  };
  const globalActions=new Set(['global.strategy.save','global.strategy.delete','global.select','global.enable']);

  // Keep the cases exhaustive without adding an export to the Host's public entry point.
  const source=readFileSync(new URL('../index.js',import.meta.url),'utf8');
  const actionsBlock=/const\s+ACTIONS\s*=\s*new Set\(\[([\s\S]*?)\]\)/.exec(source)?.[1];
  assert.ok(actionsBlock,'declared action list');
  const declared=[...actionsBlock.matchAll(/'([a-z.]+)'/g)].map((match)=>match[1]);
  const dispatched=[...source.matchAll(/\baction\s*===\s*'([a-z.]+)'/g)].map((match)=>match[1]);
  assert.deepEqual(declared.sort(),Object.keys(cases).sort());
  assert.deepEqual([...new Set(dispatched)].sort(),declared);

  const f=fixture();await apply(f.ctx);
  const unknown=await f.command({action:'not.declared'});
  assert.equal(unknown.kind,'error');
  assert.match(unknown.text,/未知 action/);
  for(const [action,[fields,expected]] of Object.entries(cases)) {
    const sample=fixture();await apply(sample.ctx);
    const request={action,...(action==='read'||globalActions.has(action)?{}:{expectedRevision:0}),...fields};
    if(action==='save') request.policy=sample.p;
    const rejected=await sample.command({...request,notAField:1});
    assert.equal(rejected.kind,'error',action);
    assert.match(rejected.text,/未知字段：notAField$/,action);
    const result=await sample.command(request);
    if(expected instanceof RegExp) {
      assert.equal(result.kind,'error',action);
      assert.match(result.text,expected,action);
    } else if(typeof expected==='number') {
      assert.equal(result.sessionId,sample.root.id,`${action}: ${JSON.stringify(result)}`);
      assert.equal(result.revision,expected,action);
    } else {
      assert.deepEqual(result,expected,action);
    }
  }
});
