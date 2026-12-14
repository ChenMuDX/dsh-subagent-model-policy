import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaults} from '../policy.js';
import {
  legacyLibrary, materializeLegacy, emptyLibrary, buildPolicy, snapshotForStrategy,
  readLibrary, readDefault, readStrategyDraft, readRoutes, readPoolEntries,
  defaultFromStrategy, importDefault, validateStrategyRefs, validateForUse, validateDefaultRefs,
  assertPoolAdditions, assertStrategyNameFree, stalePoolRefs, strategyNeedsAdjust,
  sameStrategyContent, sameSnapshotContent, limitsConflict, defaultConflict, refreshSnapshotInfo,
  readReasoning, noReasoning, assertHostActive,
  recomputeActiveAfterPoolSave, applyPoolRemovalOutcome, poolRemovalImpactCounts, poolImpactPreview,
  pruneLibraryToPool, pruneStrategyToPool, usableStrategy,
  resolveProjectScope, isUnderDirectory, readProjectRecord,
  readPresetCards, buildPresetIndex, resolveEntrySource,
  MAX_SKIPPED, MAX_CARDS, readCardEntries, setCard,
  readGlobalStrategy, globalLibraryView,
} from '../management.js';
const a={provider:'p',model:'a'}, b={provider:'p',model:'b'}, c={provider:'p',model:'c'};
const fixedPolicy=(name='S')=>({...defaults(2,[a]),enabled:true,mode:'fixed',fixedProvider:'p',fixedModel:'a'});
const strategy=(over={})=>({id:'s1',name:'实现',type:'fixed',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:'',version:1,...over});
const pool=(...routes)=>routes.map(route=>({purpose:'',note:'',...route}));
// A default captured from an auto strategy, with display names for both routes.
const autoDefault=()=>defaultFromStrategy(
  {id:'s1',name:'自选',type:'auto',models:[a,b],fixedProvider:'',fixedModel:'',strategyText:'',version:1},
  [{provider:'p',model:'a',purpose:'用途A',note:'',name:'A'},{provider:'p',model:'b',purpose:'用途B',note:'',name:'B'}],
  {maxDepth:1,maxActive:2},{now:1});

test('F-54: fallback is optional, exact and preserved across save, activation and default import',()=>{
  const rule='  按能力卡\n择优  ';
  const draft={name:'auto',type:'auto',models:[a,b],strategyText:rule,routingDefault:b};
  const saved={...readStrategyDraft(draft),id:'s1',version:1};
  assert.equal(saved.strategyText,rule);
  assert.throws(()=>readStrategyDraft({...draft,routingDefault:{...b,provider:'other'}}),/默认模型/);
  assert.throws(()=>readStrategyDraft({...draft,type:'fixed',models:[b]}),/默认模型/);
  const snap=snapshotForStrategy(saved,pool(a,b));
  const lib=readLibrary({...emptyLibrary(),pool:pool(a,b),strategies:[saved],active:{strategyId:'s1',appliedAt:1,snapshot:snap}});
  assert.deepEqual(lib.strategies[0].routingDefault,b);
  assert.deepEqual(buildPolicy(lib,2).routingDefault,b);
  assert.equal(sameStrategyContent(saved,{...saved,routingDefault:a}),false);
  assert.equal(sameSnapshotContent(snap,{...snap,routingDefault:a}),false);
  const narrowed=recomputeActiveAfterPoolSave(lib,pool(a));
  assert.equal(narrowed.kind,'narrowed'); assert.equal(narrowed.snapshot.routingDefault,undefined);
  assert.deepEqual(lib.strategies[0].routingDefault,b);
  const def=readDefault({default:defaultFromStrategy(saved,pool(a,b),null)});
  assert.deepEqual(importDefault(def,{id:'new',authorized:[a,b]}).strategies[0].routingDefault,b);
  assert.equal(importDefault(def,{id:'new',authorized:[a]}).strategies[0].routingDefault,undefined);
});

test('F-58: a session belongs to the project whose directory contains its own',()=>{
  // The Host workspace directory and a subdirectory of it.
  const workspaces=[{id:'w1',path:'G:/project',title:'project'},{id:'w2',path:'G:/project/sub',title:'sub'}];
  assert.equal(resolveProjectScope('G:/project',workspaces).id,'w1');
  // A directory below the workspace belongs to it (the user ruled S2).
  assert.equal(resolveProjectScope('G:/project/src/deep',workspaces).id,'w1');
  // The most specific project wins when two match.
  assert.equal(resolveProjectScope('G:/project/sub',workspaces).id,'w2');
  // A sibling with the same prefix is NOT inside the project.
  assert.equal(resolveProjectScope('G:/project-2',workspaces),null);
  assert.equal(isUnderDirectory('G:/project-2','G:/project'),false);
  assert.equal(isUnderDirectory('G:/project','G:/project'),true);
  assert.equal(resolveProjectScope('G:/elsewhere',workspaces),null);
  assert.equal(resolveProjectScope('',workspaces),null);
});

test('F-58: canonical directory boundaries preserve roots and significant filename characters',()=>{
  assert.equal(isUnderDirectory('/work/task','/','linux'),true);
  assert.equal(isUnderDirectory('/work/a','/work/a ','linux'),false);
  assert.equal(isUnderDirectory('/work/a\\b','/work/a','linux'),false);
  assert.equal(isUnderDirectory('G:\\work','g:/','win32'),true);
  assert.equal(isUnderDirectory('H:\\work','G:/','win32'),false);
  assert.equal(isUnderDirectory('\\\\server\\share-two','\\\\server\\share','win32'),false);
});

test('F-58: a stored project record keeps its flag, path and revision',()=>{
  const record=readProjectRecord({applied:true,path:'G:/project',title:'project',revision:3,policy:{enabled:true},library:{version:1}});
  assert.equal(record.applied,true);
  assert.equal(record.path,'G:/project');
  assert.equal(record.revision,3);
  // A missing flag means "not applied"; the library is untouched.
  const off=readProjectRecord({applied:false,path:'G:/project',title:'project',revision:1,policy:null,library:null});
  assert.equal(off.applied,false);
  assert.throws(()=>readProjectRecord(null),/项目级策略数据无效/);
});

test('F-52: preset cards match by registered name only, and ambiguous names match nothing',()=>{
  const cards=readPresetCards({format:'dsh-subagent-policy/capability-cards',cards:[
    {maker:'anthropic',canonicalModel:'claude-sonnet-5-5',aliases:[{kind:'modelId',value:'claude-sonnet-5-5'},{kind:'modelId',value:'anthropic.claude-sonnet-5-5'}],scenarios:'A',limitations:'B'},
    {maker:'openai',canonicalModel:'gpt-6.2-sol',aliases:[{kind:'modelId',value:'gpt-6.2-sol'}],scenarios:'C',limitations:'D'},
    {maker:'x',canonicalModel:'dup',aliases:[{kind:'modelId',value:'shared'},{kind:'displayName',value:'Shared'}],scenarios:'E',limitations:'F'},
    {maker:'y',canonicalModel:'dup2',aliases:[{kind:'modelId',value:'shared'}],scenarios:'G',limitations:'H'},
  ]});
  assert.equal(cards.length,4);
  const index=buildPresetIndex(cards);
  assert.equal(index.match({provider:'p',model:'claude-sonnet-5-5'}).maker,'anthropic');
  // Case and surrounding spaces are normalized; nothing else is.
  assert.equal(index.match({provider:'p',model:'  Claude-Sonnet-5-5 '}).maker,'anthropic');
  assert.equal(index.match({provider:'p',model:'anthropic.claude-sonnet-5-5'}).maker,'anthropic');
  // A name two cards claim matches neither.
  assert.equal(index.match({provider:'p',model:'shared'}),null);
  assert.equal(index.match({provider:'p',model:'Shared'}),null);
  // No wildcards, no suffix stripping, no prefix guessing.
  assert.equal(index.match({provider:'p',model:'claude-sonnet-5-5-preview'}),null);
  assert.equal(index.match({provider:'p',model:'claude-sonnet'}),null);
  assert.equal(index.match({provider:'p',model:'gpt-6.2-sol-2026'}),null);
  // A malformed card file yields no cards instead of throwing.
  assert.deepEqual(readPresetCards({format:'other',cards:[{maker:'x'}]}),[]);
  assert.deepEqual(readPresetCards(null),[]);
});

test('F-52 (2026-11-24): the bundled preset library matches the promoted deepseek aliases',()=>{
  const raw=JSON.parse(readFileSync(new URL('../presets/capability-cards.json',import.meta.url),'utf8'));
  const cards=readPresetCards(raw);
  const index=buildPresetIndex(cards);
  // 2026-11-24 用户裁决：deepseek-v4.1-flash、DeepSeek-V4.1-Flash 与官方动态 ID
  // deepseek-flash 均提升为正式别名，命中同一张 1017 卡。
  assert.equal(index.match({provider:'deepseek-official',model:'deepseek-v4.1-flash'})?.canonicalModel,'deepseek-v4.1-flash-1017');
  assert.equal(index.match({provider:'deepseek-official',model:'DeepSeek-V4.1-Flash'})?.canonicalModel,'deepseek-v4.1-flash-1017');
  assert.equal(index.match({provider:'deepseek-official',model:'deepseek-flash'})?.canonicalModel,'deepseek-v4.1-flash-1017');
  assert.equal(index.match({provider:'opencode-go',model:'deepseek-v4.1-flash'})?.canonicalModel,'deepseek-v4.1-flash-1017');
  // The promoted aliases are registered modelIds now; the display-name entry
  // stays review-only (readPresetCards never carries reviewAliases, so check
  // the raw file).
  const card=cards.find(row=>row.canonicalModel==='deepseek-v4.1-flash-1017');
  for(const name of ['deepseek-v4.1-flash','DeepSeek-V4.1-Flash','deepseek-flash']){
    assert.ok(card.aliases.some(row=>row.kind==='modelId' && row.value===name),`${name} is registered`);
  }
  const rawCard=raw.cards.find(row=>row.canonicalModel==='deepseek-v4.1-flash-1017');
  assert.equal((rawCard.reviewAliases||[]).some(row=>row.value==='deepseek-flash'),false,'the dynamic-id review entry is removed');
});

// The bundled preset library is the text the routing judge reads to decide
// which candidate gets a task, so its shape is a routing contract: the card
// set, the alias count and the wording discriminability are all pinned.
const presetRaw=()=>JSON.parse(readFileSync(new URL('../presets/capability-cards.json',import.meta.url),'utf8'));

test('F-52: the bundled preset library keeps its nine canonical models and alias counts',()=>{
  const cards=readPresetCards(presetRaw());
  // A rename, a drop or an extra card changes which candidate a route
  // resolves to, so every canonical model is asserted one by one.
  const expected=['gpt-6.2-astra','gpt-6.2-sol','claude-sonnet-5-5','deepseek-v4.1-flash-1017',
    'deepseek-v4-pro-0813','minimax-m3.1-flash','qwen3.8-flash','qwen4-max','glm-5.3-flash'];
  assert.equal(cards.length,9,'the preset library still holds nine cards');
  for(const model of expected){
    assert.ok(cards.some(card=>card.canonicalModel===model),`${model} keeps its card`);
  }
  // The alias count decides how many channel names reach a card at all.
  const aliasCounts={'gpt-6.2-astra':2,'gpt-6.2-sol':2,'claude-sonnet-5-5':3,'deepseek-v4.1-flash-1017':4,
    'deepseek-v4-pro-0813':1,'minimax-m3.1-flash':2,'qwen3.8-flash':2,'qwen4-max':1,'glm-5.3-flash':2};
  for(const [model,count] of Object.entries(aliasCounts)){
    const card=cards.find(row=>row.canonicalModel===model);
    assert.equal(card.aliases.length,count,`${model} keeps ${count} aliases`);
  }
});

test('F-52: every preset card carries a non-empty, pairwise distinct scenario and limitation',()=>{
  const cards=readPresetCards(presetRaw());
  // The judge reads both fields before delegating: an empty field gives it
  // nothing to route on and no condition to exclude a candidate with.
  for(const card of cards){
    assert.ok(card.scenarios.trim().length>0,`${card.canonicalModel} states a scenario`);
    assert.ok(card.limitations.trim().length>0,`${card.canonicalModel} states a limitation`);
    // A one-word shell carries no routing signal; an over-long paragraph is
    // not usable as a hard exclusion condition.
    assert.ok(card.scenarios.length>=15 && card.scenarios.length<=120,`${card.canonicalModel} scenario stays within 15..120`);
    assert.ok(card.limitations.length>=15 && card.limitations.length<=120,`${card.canonicalModel} limitation stays within 15..120`);
  }
  // Reusing one sentence across cards leaves two candidates with the same
  // routing text, which makes them indistinguishable.
  const scenarios=cards.map(card=>card.scenarios);
  assert.equal(new Set(scenarios).size,scenarios.length,'each card states its own scenario');
  const limitations=cards.map(card=>card.limitations);
  assert.equal(new Set(limitations).size,limitations.length,'each card states its own limitation');
});

test('F-52: rewriting the preset text does not change how a route resolves to a card',()=>{
  const raw=presetRaw();
  const index=buildPresetIndex(readPresetCards(raw));
  // The deepseek dynamic id and its display name still reach the 1017 card.
  assert.equal(index.match({provider:'deepseek-official',model:'deepseek-v4.1-flash'})?.canonicalModel,'deepseek-v4.1-flash-1017');
  assert.equal(index.match({provider:'deepseek-official',model:'DeepSeek-V4.1-Flash'})?.canonicalModel,'deepseek-v4.1-flash-1017');
  assert.equal(index.match({provider:'deepseek-official',model:'deepseek-flash'})?.canonicalModel,'deepseek-v4.1-flash-1017');
  // The review-only entry stays out of the matching keys.
  const rawCard=raw.cards.find(row=>row.canonicalModel==='deepseek-v4.1-flash-1017');
  assert.equal((rawCard.reviewAliases||[]).some(row=>row.value==='deepseek-flash'),false,'the dynamic-id review entry is removed');
});

test('F-52: the source marker records preset, user edits and user clears',()=>{
  const card={maker:'m',canonicalModel:'c',scenarios:'S',limitations:'L'};
  // A new empty entry that a card covers is filled from the preset.
  assert.equal(resolveEntrySource(undefined,{purpose:'',note:''},card),'preset');
  // An entry the user wrote is the user's, never the preset's.
  assert.equal(resolveEntrySource(undefined,{purpose:'mine',note:''},card),'user');
  // A preset entry stays a preset until the user touches it.
  assert.equal(resolveEntrySource({source:'preset'},{purpose:'S',note:'L'},card),'preset');
  assert.equal(resolveEntrySource({source:'preset'},{purpose:'edited',note:'L'},card),'user');
  // Clearing the text marks it as the user's, so a preset never refills it.
  assert.equal(resolveEntrySource({source:'preset'},{purpose:'',note:''},card),'user');
  assert.equal(resolveEntrySource({source:'user'},{purpose:'mine',note:''},card),'user');
  // No card and no previous entry leaves the entry unmarked.
  assert.equal(resolveEntrySource(undefined,{purpose:'',note:''},null),'');
});

test('legacy fixed view preserves content and limits without becoming explicit',()=>{
  const policy={...fixedPolicy(),strategyText:'说明',maxDepth:2,maxActive:3};
  policy.models[0].scenarios='实现';
  policy.models[0].limitations='限制';
  const library=legacyLibrary(policy);
  assert.equal(library.explicit,undefined);
  assert.equal(library.strategies[0].type,'fixed');
  assert.equal(library.strategies[0].legacy,true);
  assert.equal(library.strategies[0].version,1);
  assert.deepEqual(library.limits,{maxDepth:2,maxActive:3});
  assert.equal(library.active.strategyId,'legacy');
  assert.equal(library.active.snapshot.modelsInfo[0].purpose,'实现');
  assert.equal(library.active.snapshot.modelsInfo[0].note,'限制');
});

test('legacy multi-candidate fixed keeps every model and a non-first target',()=>{
  const policy={...fixedPolicy(),models:[a,b],fixedProvider:'p',fixedModel:'b',preset:'quality',strategyText:'旧固定说明',maxDepth:2,maxActive:3};
  policy.models[0]={...policy.models[0],scenarios:'场景A',limitations:'限制A',cost:'low',speed:'fast',source:'user'};
  policy.models[1]={...policy.models[1],scenarios:'场景B',limitations:'限制B',cost:'medium',speed:'slow',source:'tested'};
  const library=legacyLibrary(policy);
  assert.deepEqual(library.strategies[0].models.map(route=>route.model),['a','b']);
  assert.equal(library.strategies[0].fixedModel,'b');
  assert.equal(library.strategies[0].strategyText,'旧固定说明');
  assert.equal(library.active.snapshot.models.length,2);
  assert.equal(library.active.snapshot.fixedModel,'b');
  assert.equal(library.active.snapshot.strategyText,'旧固定说明');
  assert.equal(library.active.snapshot.legacy,true);
  const parsed=readLibrary(JSON.parse(JSON.stringify(materializeLegacy(policy))));
  assert.equal(parsed.strategies[0].legacy,true);
  assert.equal(parsed.strategies[0].models.length,2);
  assert.equal(parsed.strategies[0].fixedModel,'b');
  assert.equal(parsed.active.snapshot.legacy,true);
  assert.equal(parsed.active.snapshot.models.length,2);
  assert.equal(parsed.active.snapshot.fixedModel,'b');
  // The materialized legacy policy keeps its preset and per-model metadata for
  // the effective runtime policy until an explicit save replaces it.
  assert.equal(parsed.legacyPolicy.preset,'quality');
  const built=buildPolicy(parsed,2);
  assert.equal(built.mode,'fixed');
  assert.equal(built.preset,'quality');
  assert.equal(built.strategyText,'旧固定说明');
  assert.equal(built.fixedModel,'b');
  assert.equal(built.models[0].cost,'low');
  assert.equal(built.models[0].source,'user');
  assert.equal(built.models[1].cost,'medium');
  assert.equal(built.models[1].speed,'slow');
});

test('buildPolicy folds refreshed pool descriptions into the legacy policy without other changes',()=>{
  const policy={...fixedPolicy(),preset:'quality',strategyText:'旧固定说明',maxDepth:2,maxActive:3};
  policy.models[0]={...policy.models[0],scenarios:'旧场景',limitations:'旧限制',cost:'low',speed:'fast',source:'user'};
  const library=materializeLegacy(policy);
  // pool.note/save/sync refresh only the active snapshot descriptions.
  library.pool=[{provider:'p',model:'a',purpose:'新用途',note:'新说明'}];
  library.active={...library.active,snapshot:refreshSnapshotInfo(library.active.snapshot,library.pool)};
  const built=buildPolicy(library,2);
  assert.equal(built.preset,'quality');
  assert.equal(built.strategyText,'旧固定说明');
  assert.equal(built.fixedProvider,'p');
  assert.equal(built.fixedModel,'a');
  assert.equal(built.models[0].scenarios,'新用途');
  assert.equal(built.models[0].limitations,'新说明');
  assert.equal(built.models[0].cost,'low');
  assert.equal(built.models[0].speed,'fast');
  assert.equal(built.models[0].source,'user');
  assert.deepEqual(library.limits,{maxDepth:2,maxActive:3});
  assert.equal(built.maxDepth,2);
  assert.equal(built.maxActive,3);
  // The stored legacy copy is never mutated by the read path.
  assert.equal(library.legacyPolicy.models[0].scenarios,'旧场景');
  assert.equal(library.legacyPolicy.models[0].limitations,'旧限制');
});

test('legacy multi-candidate fixed is only accepted from explicit legacy records',()=>{
  const multi={...strategy(),models:[a,b],fixedModel:'b'};
  assert.throws(()=>readLibrary({version:1,strategies:[multi],pool:pool(a,b)}),/固定模型必须只有一个路由/);
  const parsed=readLibrary({version:1,strategies:[{...multi,legacy:true}],pool:pool(a,b)});
  assert.equal(parsed.strategies[0].legacy,true);
  const snapshot={...snapshotForStrategy({...strategy(),models:[a,b],fixedModel:'b'},pool(a,b),{now:1}),fixedModel:'b'};
  assert.throws(()=>readLibrary({version:1,strategies:[],pool:pool(a,b),active:{strategyId:'s1',appliedAt:1,snapshot}}),/固定模型必须只有一个路由/);
  const legacySnapshot={...snapshot,legacy:true};
  const active=readLibrary({version:1,strategies:[],pool:pool(a,b),active:{strategyId:'s1',appliedAt:1,snapshot:legacySnapshot}});
  assert.equal(active.active.snapshot.legacy,true);
  assert.equal(active.active.snapshot.fixedModel,'b');
});

test('snapshot keeps a non-empty fixed strategyText and legacy marker',()=>{
  const snap=snapshotForStrategy(strategy({strategyText:'固定说明',legacy:true}),pool(a),{now:1});
  assert.equal(snap.strategyText,'固定说明');
  assert.equal(snap.legacy,true);
  assert.equal(snap.fixedProvider,'p');
  assert.equal(snap.fixedModel,'a');
});

test('a legacy multi-candidate fixed default imports into a readable legacy strategy',()=>{
  const legacy={...strategy({models:[a,b],fixedModel:'b'}),legacy:true,strategyText:'旧默认'};
  const value=defaultFromStrategy(legacy,pool(a,b),{maxDepth:1,maxActive:2},{now:1});
  assert.equal(value.legacy,true);
  const parsed=readDefault({revision:1,default:JSON.parse(JSON.stringify(value))});
  assert.equal(parsed.models.length,2);
  assert.equal(parsed.fixedModel,'b');
  const library=importDefault(parsed,{now:2,id:'new-id'});
  const round=readLibrary(JSON.parse(JSON.stringify(library)));
  assert.equal(round.strategies[0].legacy,true);
  assert.equal(round.strategies[0].models.length,2);
  assert.equal(round.strategies[0].fixedModel,'b');
});

test('legacy inherit stays inherit for read-only compatibility',()=>{
  const policy={...defaults(2,[a,b]),enabled:true,mode:'inherit'};
  const library=legacyLibrary(policy);
  assert.equal(library.strategies[0].type,'inherit');
  assert.equal(library.strategies[0].id,'legacy-inherit');
  assert.equal(library.active.snapshot.type,'inherit');
  assert.deepEqual(buildPolicy(materializeLegacy(policy),2).mode,'inherit');
  const parsed=readLibrary(JSON.parse(JSON.stringify(materializeLegacy(policy))));
  assert.equal(parsed.strategies[0].type,'inherit');
  assert.equal(parsed.active.snapshot.legacy,true);
});

test('materialized legacy round-trips through storage validation',()=>{
  const library=materializeLegacy({...fixedPolicy(),maxDepth:2,maxActive:3});
  const parsed=readLibrary(JSON.parse(JSON.stringify(library)));
  assert.equal(parsed.strategies.length,1);
  assert.equal(parsed.strategies[0].type,'fixed');
  assert.deepEqual(parsed.limits,{maxDepth:2,maxActive:3});
});

test('empty library is closed and adds no local limits',()=>{
  const library=emptyLibrary({now:5});
  assert.deepEqual(library.strategies,[]);
  assert.equal(library.limits,null);
  assert.equal(library.active,null);
  assert.deepEqual(library.initialized,{at:5,defaultRevision:null,source:'none'});
  const policy=buildPolicy(library,2);
  assert.equal(policy.enabled,false);
  assert.equal(policy.limitsUnset,true);
  assert.equal(policy.maxDepth,2);
});

test('an applied strategy drives mode, models and text with current limits',()=>{
  const library={...emptyLibrary(),limits:{maxDepth:1,maxActive:2},strategies:[strategy()],active:{strategyId:'s1',appliedAt:1,snapshot:snapshotForStrategy(strategy(),pool(a),{now:1})}};
  const policy=buildPolicy(library,2);
  assert.equal(policy.enabled,true);
  assert.equal(policy.mode,'fixed');
  assert.equal(policy.maxDepth,1);
  assert.equal(policy.maxActive,2);
  assert.deepEqual(policy.models.map(item=>item.model),['a']);
});

test('snapshot captures pool descriptions at snapshot time',()=>{
  const entries=[{...a,purpose:'常规',note:'限制',name:'A'}];
  const snap=snapshotForStrategy(strategy(),entries,{now:9});
  assert.equal(snap.modelsInfo[0].name,'A');
  assert.equal(snap.modelsInfo[0].purpose,'常规');
  assert.equal(snap.modelsInfo[0].note,'限制');
  assert.equal(snap.limits,null);
});

test('library validation rejects version, duplicate routes and bad fixed targets',()=>{
  assert.throws(()=>readLibrary({version:2,strategies:[],pool:[]}),/版本/);
  assert.throws(()=>readLibrary({version:1,strategies:[strategy()],pool:[{...a,purpose:'x',note:'y'},{...a,purpose:'x',note:'y'}]}),/重复/);
  assert.throws(()=>readLibrary({version:1,strategies:[strategy({fixedModel:'b'})],pool:pool(a)}),/固定路由/);
  // F-66: a strategy whose candidates were all removed from the pool keeps an
  // empty model list — that is the state, not a broken record.
  const pruned=readLibrary({version:1,strategies:[strategy({type:'auto',models:[]})],pool:pool(a)});
  assert.deepEqual(pruned.strategies[0].models,[]);
  const emptyFixed=readLibrary({version:1,strategies:[strategy({type:'fixed',models:[],fixedProvider:'',fixedModel:''})],pool:pool(a)});
  assert.deepEqual(emptyFixed.strategies[0].models,[]);
  assert.equal(emptyFixed.strategies[0].fixedProvider,'');
});

test('readDefault returns null for none and round-trips a copy',()=>{
  assert.equal(readDefault({revision:0,default:null}),null);
  const value=defaultFromStrategy(strategy(),pool({...a,name:'A'}),{maxDepth:1,maxActive:2},{now:7});
  const parsed=readDefault({revision:3,default:JSON.parse(JSON.stringify(value))});
  assert.equal(parsed.name,'实现');
  assert.deepEqual(parsed.limits,{maxDepth:1,maxActive:2});
  assert.equal(parsed.sourceVersion,1);
  parsed.models.push(b);
  assert.equal(value.models.length,1);
});

test('default rejects inherit and copies rather than sharing pool objects',()=>{
  assert.throws(()=>defaultFromStrategy(strategy({type:'inherit',fixedProvider:'',fixedModel:''}),pool(a),null),/跟随/);
  const entries=[{...a,purpose:'用途',note:'说明',name:'A'}];
  const value=defaultFromStrategy(strategy(),entries,{maxDepth:1,maxActive:2},{now:1});
  entries[0].purpose='changed';
  assert.equal(value.modelsInfo[0].purpose,'用途');
});

test('importDefault copies content, imports only referenced pool, never enables',()=>{
  const value=defaultFromStrategy(strategy({name:'默认'}),[{...a,purpose:'用途',note:'说明',name:'A'},{...b,purpose:'无关',note:'',name:'B'}],{maxDepth:1,maxActive:2},{now:1});
  const library=importDefault(value,{now:5,id:'new-id',defaultRevision:9});
  assert.equal(library.strategies.length,1);
  assert.equal(library.strategies[0].id,'new-id');
  assert.equal(library.strategies[0].name,'默认');
  assert.deepEqual(library.pool.map(item=>item.model),['a']);
  assert.deepEqual(library.limits,{maxDepth:1,maxActive:2});
  assert.equal(library.active,null);
  assert.deepEqual(library.initialized,{at:5,defaultRevision:9,source:'default'});
  const policy=buildPolicy(library,2);
  assert.equal(policy.enabled,false);
  assert.equal(policy.limitsUnset,false);
});

test('F-66: strategy references must stay in the pool — a saved reference is never exempt',()=>{
  assert.throws(()=>validateStrategyRefs({...strategy(),models:[b]},pool(a)),/不在会话池/);
  // F-66: the pool is the single source, so a reference outside it is refused
  // even when the strategy already carried it.
  assert.throws(()=>validateStrategyRefs({...strategy(),models:[b]},pool(a),strategy({models:[b]})),/不在会话池/);
  assert.equal(validateStrategyRefs(strategy(),pool(a)),true);
});

test('strategy names are unique but the strategy may keep its own name',()=>{
  const library={strategies:[strategy()]};
  assert.throws(()=>assertStrategyNameFree(library,'实现'),/同名/);
  assert.equal(assertStrategyNameFree(library,'实现','s1'),true);
});

test('shared use gate checks pool, host authorization, availability and live capacity',()=>{
  const base={authorized:[a,b],available:[a,b],ceiling:2,hostActive:8,hostActiveKnown:true};
  assert.throws(()=>validateForUse(strategy(),pool(),{maxDepth:1,maxActive:2},base),/不在会话池/);
  assert.throws(()=>validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:2},{...base,authorized:[b]}),/未获/);
  assert.throws(()=>validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:2},{...base,available:[b]}),/不可用/);
  assert.equal(validateForUse(strategy(),pool(a),null,base),true);
  assert.throws(()=>validateForUse(strategy(),pool(a),null,{...base,hostActiveKnown:false}),/无法确认宿主/);
  assert.equal(validateForUse(strategy(),pool(a),{maxDepth:3,maxActive:2},base),true,'a saved limit above the Host ceiling clamps at admission and no longer refuses');
  assert.throws(()=>validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:0},base),/1–32/);
  assert.throws(()=>validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:2},{...base,hostActiveKnown:false}),/无法确认宿主/);
  assert.equal(validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:5},{...base,hostActive:4}),true,'an over-ceiling maxActive no longer refuses');
  assert.equal(validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:4},{...base,hostActive:4}),true);
  assert.equal(validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:2},base),true);
});

test('a legacy fixed strategy may target a non-first candidate',()=>{
  const legacy=strategy({models:[a,b],fixedModel:'b',legacy:true});
  assert.equal(validateForUse(legacy,pool(a,b),{maxDepth:1,maxActive:2},{authorized:[a,b],available:[a,b],ceiling:2,hostActive:4,hostActiveKnown:true}),true);
});

test('limits and default conflicts are computed from real ceilings only',()=>{
  assert.deepEqual(limitsConflict({maxDepth:2,maxActive:3},{maxDepth:1,maxActive:null}),{depthOver:true,activeOver:false,maxDepth:1,maxActive:null,activeKnown:false});
  assert.equal(limitsConflict({maxDepth:1,maxActive:3},{maxDepth:1,maxActive:null}),null);
  assert.equal(limitsConflict(null,{maxDepth:1}),null);
  assert.deepEqual(limitsConflict({maxDepth:1,maxActive:5},{maxDepth:1,maxActive:4,activeKnown:true}),{depthOver:false,activeOver:true,maxDepth:1,maxActive:4,activeKnown:true});
  assert.equal(limitsConflict({maxDepth:1,maxActive:4},{maxDepth:1,maxActive:4,activeKnown:true}),null);
  assert.equal(limitsConflict({maxDepth:1,maxActive:5},{maxDepth:1,maxActive:null,activeKnown:false}),null);
  assert.equal(defaultConflict({limits:{maxDepth:1,maxActive:2}},{maxDepth:1,maxActive:null}),null);
  assert.equal(defaultConflict({limits:{maxDepth:1,maxActive:5}},{maxDepth:1,maxActive:4}).activeOver,true);
  assert.equal(defaultConflict({limits:{maxDepth:1,maxActive:5}},{maxDepth:1,maxActive:4,maxActiveKnown:true}).activeOver,true);
  assert.equal(defaultConflict({limits:{maxDepth:1,maxActive:5}},{maxDepth:1,maxActive:null,maxActiveKnown:false}),null);
});

test('pool save rejects unauthorized additions and allows reference removals (F-59)',()=>{
  assert.throws(()=>assertPoolAdditions([{...b,purpose:'',note:''}],[],{authorized:[a],available:[a]}),/授权/);
  assert.throws(()=>assertPoolAdditions([{...b,purpose:'',note:''}],[],{authorized:[a,b],available:[a]}),/不可用/);
  const active=snapshotForStrategy(strategy(),pool(a),{now:1});
  // F-59: removing a referenced model no longer throws; additions are still gated.
  assert.equal(assertPoolAdditions([], [...pool(a)],{authorized:[a],available:[a]}),true);
  assert.equal(assertPoolAdditions([...pool(b)], [...pool(a)],{authorized:[a,b],available:[a,b]}),true);
  assert.equal(assertPoolAdditions([...pool(a)], [...pool(a)],{authorized:[a],available:[a]}),true);
});

test('F-59: recompute narrows, stops or keeps the active strategy after a pool save',()=>{
  const autoStrategy={id:'s2',name:'自选',type:'auto',models:[a,b],fixedProvider:'',fixedModel:'',strategyText:'',version:1};
  // unchanged: every reference still in the pool.
  const lib1={version:1,strategies:[autoStrategy],pool:pool(a,b),limits:null,active:{strategyId:'s2',appliedAt:1,snapshot:snapshotForStrategy(autoStrategy,pool(a,b),{now:1})}};
  assert.equal(recomputeActiveAfterPoolSave(lib1,pool(a,b)).kind,'unchanged');
  // narrowed: one reference left the pool; snapshot keeps only the remaining one.
  const lib2={...lib1,active:{strategyId:'s2',appliedAt:1,snapshot:snapshotForStrategy(autoStrategy,pool(a,b),{now:1})}};
  const outcome=recomputeActiveAfterPoolSave(lib2,pool(a));
  assert.equal(outcome.kind,'narrowed');
  assert.deepEqual(outcome.snapshot.models,[a]);
  assert.equal(outcome.snapshot.modelsInfo.length,1);
  assert.equal(outcome.snapshot.version,autoStrategy.version);
  // stopped: no reference remains.
  const outcome2=recomputeActiveAfterPoolSave(lib2,pool(c));
  assert.equal(outcome2.kind,'stopped');
  assert.equal(outcome2.strategyId,'s2');
  // none: nothing enabled.
  assert.equal(recomputeActiveAfterPoolSave({...lib1,active:null},pool(c)).kind,'none');
});

test('F-59: apply narrows the snapshot and the legacy models set without touching other fields',()=>{
  const autoStrategy={id:'s1',name:'自选',type:'auto',models:[a,b],fixedProvider:'',fixedModel:'',strategyText:'',version:1};
  const lib={version:1,strategies:[autoStrategy],pool:pool(a,b),limits:null,active:{strategyId:'s1',appliedAt:1,snapshot:snapshotForStrategy(autoStrategy,pool(a,b),{now:1})}};
  const outcome=recomputeActiveAfterPoolSave(lib,pool(a));
  assert.equal(applyPoolRemovalOutcome(lib,outcome,pool(a),{now:99}),true);
  assert.equal(lib.active.snapshot.models.length,1);
  assert.equal(lib.active.appliedAt,99);
  assert.equal(lib.strategies[0].models.length,2,'saved references are never rewritten');
  assert.equal(lib.strategies[0].version,1);
  assert.equal(lib.strategies[0].poolRemovalStop,undefined);

  // legacy copy narrows its models only; preset/text stay as saved.
  const policy={...fixedPolicy('L'),models:[a,b],fixedProvider:'p',fixedModel:'a',preset:'quality',strategyText:'旧说明'};
  // removing a non-target legacy candidate (b) narrows to the target route.
  const legacy2=materializeLegacy({...policy,fixedProvider:'p',fixedModel:'a'});
  const legacyOutcome2=recomputeActiveAfterPoolSave(legacy2,pool(a));
  assert.equal(legacyOutcome2.kind,'narrowed');
  applyPoolRemovalOutcome(legacy2,legacyOutcome2,pool(a),{now:9});
  assert.deepEqual(legacy2.legacyPolicy.models.map(route=>route.model),['a']);
  assert.equal(legacy2.legacyPolicy.preset,'quality','preset stays as saved');
  assert.equal(legacy2.legacyPolicy.strategyText,'旧说明');
  // removing the fixed target itself stops the legacy strategy.
  const legacy3=materializeLegacy({...policy,fixedProvider:'p',fixedModel:'a'});
  const legacyOutcome3=recomputeActiveAfterPoolSave(legacy3,pool(b));
  assert.equal(legacyOutcome3.kind,'stopped','legacy fixed target removed stops the strategy');
});

test('F-66: the stopped outcome clears active and leaves no disable marker',()=>{
  const autoStrategy={id:'s1',name:'自选',type:'auto',models:[a,b],fixedProvider:'',fixedModel:'',strategyText:'',version:1};
  const lib={version:1,strategies:[autoStrategy],pool:pool(a,b),limits:null,active:{strategyId:'s1',appliedAt:1,snapshot:snapshotForStrategy(autoStrategy,pool(a,b),{now:1})}};
  const outcome=recomputeActiveAfterPoolSave(lib,pool(c));
  assert.equal(applyPoolRemovalOutcome(lib,outcome,pool(c)),true);
  assert.equal(lib.active,null);
  assert.equal(lib.strategies[0].poolRemovalStop,undefined,'the empty model list is the state, not a marker');
  // The counts for the panel summary notice: a strategy that loses candidates
  // is narrowed, a fixed strategy whose target left is blocked.
  const libB={version:1,strategies:[autoStrategy],pool:pool(a,b),limits:null,active:{strategyId:'s1',appliedAt:1,snapshot:snapshotForStrategy(autoStrategy,pool(a,b),{now:1})}};
  const counts=poolRemovalImpactCounts(libB,pool(c));
  assert.deepEqual(counts,{narrowed:1,blocked:0,total:1});
  const counts2=poolRemovalImpactCounts({...libB,strategies:[autoStrategy,{...autoStrategy,id:'s2',name:'未启用'}]},pool(a));
  // Both strategies lose one candidate and keep the other one → narrowed.
  assert.deepEqual(counts2,{narrowed:2,blocked:0,total:2});
  const fixedStrategy={id:'s3',name:'固定',type:'fixed',models:[a],fixedProvider:a.provider,fixedModel:a.model,strategyText:'',version:1};
  const counts3=poolRemovalImpactCounts({version:1,strategies:[fixedStrategy],pool:pool(a),limits:null,active:null},pool(b));
  assert.deepEqual(counts3,{narrowed:0,blocked:1,total:1},'a fixed strategy whose target left is blocked');
  assert.deepEqual(poolImpactPreview({version:1,strategies:[autoStrategy,fixedStrategy],pool:pool(a,b),limits:null,active:null},pool(b)),{narrowed:['自选'],blocked:['固定']});
});

test('stale references mark strategies for adjustment, including fixed targets',()=>{
  assert.deepEqual(stalePoolRefs(strategy(),pool()),[a]);
  assert.equal(strategyNeedsAdjust(strategy(),pool()),true);
  assert.equal(strategyNeedsAdjust(strategy(),pool(a)),false);
  const staleFixed={...strategy(),models:[]};
  assert.deepEqual(stalePoolRefs(staleFixed,pool()),[a]);
});

test('strategy content comparison ignores id/version and detects real edits',()=>{
  assert.equal(sameStrategyContent(strategy(),strategy({version:9})),true);
  assert.equal(sameStrategyContent(strategy(),strategy({name:'改名'})),false);
  assert.equal(sameStrategyContent(strategy(),strategy({models:[b]})),false);
});

test('snapshot comparison ignores version/time but detects description changes',()=>{
  const left=snapshotForStrategy(strategy(),pool({...a,name:'A',purpose:'p',note:''}),{now:1});
  const right=snapshotForStrategy(strategy({version:2}),pool({...a,name:'A',purpose:'p',note:''}),{now:2});
  assert.equal(sameSnapshotContent(left,right),true);
  const changed=snapshotForStrategy(strategy(),pool({...a,name:'A',purpose:'p',note:'新说明'}),{now:2});
  assert.equal(sameSnapshotContent(left,changed),false);
});

test('refreshSnapshotInfo follows pool purposes and notes but keeps identity and version',()=>{
  const snap=snapshotForStrategy(strategy(),pool({...a,name:'显示名',purpose:'旧用途',note:'旧说明'}),{now:1});
  const next=refreshSnapshotInfo(snap,[{provider:'p',model:'a',purpose:'新用途',note:'新说明'}]);
  assert.equal(next.version,snap.version);
  assert.equal(next.strategyId,snap.strategyId);
  assert.equal(next.name,snap.name);
  assert.equal(next.capturedAt,snap.capturedAt);
  assert.deepEqual(next.models,snap.models);
  assert.equal(next.modelsInfo[0].name,'显示名');
  assert.equal(next.modelsInfo[0].purpose,'新用途');
  assert.equal(next.modelsInfo[0].note,'新说明');
  // The input snapshot is never mutated.
  assert.equal(snap.modelsInfo[0].purpose,'旧用途');
  assert.equal(refreshSnapshotInfo(null,[]),null);
  // A route that left the pool keeps its display name but loses stale descriptions.
  const stale=refreshSnapshotInfo(snap,[]);
  assert.equal(stale.modelsInfo[0].name,'显示名');
  assert.equal(stale.modelsInfo[0].purpose,'');
  assert.equal(stale.modelsInfo[0].note,'');
});

test('strategy drafts normalize fixed pairs and reject invalid shapes',()=>{
  const draft=readStrategyDraft({name:' S ',type:'fixed',models:[a],fixedProvider:'',fixedModel:'',strategyText:'ignored'});
  assert.equal(draft.name,'S');
  assert.equal(draft.fixedProvider,'p');
  assert.equal(draft.strategyText,'');
  assert.throws(()=>readStrategyDraft({name:'S',type:'auto',models:[a],fixedProvider:'p',fixedModel:'a',strategyText:''}),/不应包含/);
  assert.throws(()=>readStrategyDraft({name:'S',type:'auto',models:[],strategyText:''}),/至少/);
  assert.throws(()=>readStrategyDraft({name:'S',type:'inherit',models:[a],strategyText:''}),/类型/);
  assert.throws(()=>readStrategyDraft({name:'S',type:'fixed',models:[a],extra:true}),/未知字段/);
  assert.throws(()=>readStrategyDraft({name:'x'.repeat(61),type:'fixed',models:[a]}),/过长/);
});

test('route and pool inputs reject duplicates, unknown fields and oversized text',()=>{
  assert.throws(()=>readRoutes([a,a]),/重复/);
  assert.throws(()=>readRoutes([{provider:'p'}] ),/model/);
  assert.throws(()=>readPoolEntries([{...a,purpose:'',note:'',extra:1}]),/未知字段/);
  assert.throws(()=>readPoolEntries([{...a,purpose:'x'.repeat(501),note:''}]),/过长/);
});

test('importDefault keeps only the authorized subset of an auto default',()=>{
  const value=autoDefault();
  const library=importDefault(value,{now:2,id:'new-id',defaultRevision:3,authorized:[a]});
  assert.equal(library.strategies.length,1);
  assert.deepEqual(library.strategies[0].models,[a]);
  assert.deepEqual(library.pool.map(item=>item.model),['a']);
  assert.deepEqual(library.limits,{maxDepth:1,maxActive:2});
  assert.equal(library.active,null);
  assert.deepEqual(library.initialized,{at:2,defaultRevision:3,source:'default',
    skipped:[{provider:'p',model:'b',name:'B',reason:'unauthorized'}]});
  // The recorded default is never mutated by the import.
  assert.deepEqual(value.models,[a,b]);
  assert.equal(value.modelsInfo.length,2);
});

test('importDefault closes an auto default whose routes are all unauthorized',()=>{
  const library=importDefault(autoDefault(),{now:5,id:'new-id',defaultRevision:1,authorized:[c]});
  assert.deepEqual(library.strategies,[]);
  assert.deepEqual(library.pool,[]);
  assert.deepEqual(library.limits,{maxDepth:1,maxActive:2});
  assert.equal(library.active,null);
  assert.deepEqual(library.initialized.skipped,[
    {provider:'p',model:'a',name:'A',reason:'unauthorized'},
    {provider:'p',model:'b',name:'B',reason:'unauthorized'},
  ]);
});

test('importDefault imports nothing when the fixed default target is unauthorized',()=>{
  const value=defaultFromStrategy(strategy({name:'固定'}),[{provider:'p',model:'a',purpose:'',note:'',name:'A'}],{maxDepth:1,maxActive:2},{now:1});
  const library=importDefault(value,{now:2,id:'new-id',authorized:[b]});
  assert.deepEqual(library.strategies,[]);
  assert.deepEqual(library.pool,[]);
  assert.deepEqual(library.limits,{maxDepth:1,maxActive:2});
  assert.deepEqual(library.initialized.skipped,[{provider:'p',model:'a',name:'A',reason:'fixed-target-unauthorized'}]);
});

test('an unauthorized fixed target wins over a still-authorized candidate',()=>{
  const legacy={...strategy({name:'旧固定',models:[a,b],fixedModel:'a'}),legacy:true};
  const value=defaultFromStrategy(legacy,[{provider:'p',model:'a',purpose:'',note:'',name:'A'},{provider:'p',model:'b',purpose:'',note:'',name:'B'}],null,{now:1});
  const library=importDefault(value,{now:2,id:'new-id',authorized:[b]});
  assert.deepEqual(library.strategies,[]);
  assert.deepEqual(library.pool,[]);
  assert.equal(library.limits,null);
  // Every dropped route is reported, not only the lost routing target.
  assert.deepEqual(library.initialized.skipped,[{provider:'p',model:'a',name:'A',reason:'fixed-target-unauthorized'}]);
  const all={...strategy({name:'旧固定',models:[a,b],fixedModel:'a'}),legacy:true};
  const closed=importDefault(defaultFromStrategy(all,[{provider:'p',model:'a',name:'A'},{provider:'p',model:'b',name:'B'}],null,{now:1}),{now:2,id:'new-id',authorized:[c]});
  assert.deepEqual(closed.initialized.skipped.map(entry=>entry.reason),['fixed-target-unauthorized','fixed-target-unauthorized']);
  assert.deepEqual(closed.initialized.skipped.map(entry=>entry.model),['a','b']);
});

test('importDefault without a live authorization list imports the default unchanged',()=>{
  const value=autoDefault();
  const limited=importDefault(value,{now:1,id:'new-id',defaultRevision:0,authorized:null});
  assert.deepEqual(limited.pool.map(item=>item.model),['a','b']);
  assert.deepEqual(limited.strategies[0].models,[a,b]);
  assert.deepEqual(limited.initialized,{at:1,defaultRevision:0,source:'default'});
  assert.equal('skipped' in limited.initialized,false);
  // Omitting the option is the same as an explicit null.
  assert.deepEqual(importDefault(value,{now:1,id:'new-id',defaultRevision:0}).initialized,limited.initialized);
});

test('a fully authorized default imports with no skipped records',()=>{
  const library=importDefault(autoDefault(),{now:3,id:'new-id',defaultRevision:2,authorized:[a,b]});
  assert.deepEqual(library.pool.map(item=>item.model),['a','b']);
  assert.deepEqual(library.strategies[0].models,[a,b]);
  assert.deepEqual(library.initialized,{at:3,defaultRevision:2,source:'default'});
});

test('initialized.skipped round-trips and old or malformed records stay readable',()=>{
  const imported=importDefault(autoDefault(),{now:3,id:'new-id',defaultRevision:2,authorized:[a]});
  const parsed=readLibrary(JSON.parse(JSON.stringify(imported)));
  assert.deepEqual(parsed.initialized,imported.initialized);
  assert.deepEqual(parsed.initialized.skipped,[{provider:'p',model:'b',name:'B',reason:'unauthorized'}]);
  // A record written before `skipped` existed keeps its exact shape.
  const old=readLibrary({version:1,strategies:[],pool:[],initialized:{at:1,defaultRevision:4,source:'default'}});
  assert.deepEqual(old.initialized,{at:1,defaultRevision:4,source:'default'});
  assert.equal('skipped' in old.initialized,false);
  // Malformed entries are sanitized away, names are trimmed, and the list is
  // capped; a damaged diagnostic field never makes the library unreadable.
  const wide=readLibrary({version:1,strategies:[],pool:[],initialized:{at:1,defaultRevision:null,source:'none',skipped:[
    {provider:'p',model:'x',name:'  X  ',reason:'unauthorized'},
    {provider:'p',model:'y',reason:'bogus'},
    {provider:'p',model:'z',name:'Z'},
    {provider:'',model:'n',reason:'unauthorized'},
    'not-an-object',
    {provider:'p',model:'long',name:'n'.repeat(80),reason:'fixed-target-unauthorized'},
    ...Array.from({length:40},(_,index)=>({provider:'p',model:`m${index}`,name:`N${index}`,reason:'fixed-target-unauthorized'})),
  ]}});
  assert.equal(wide.initialized.skipped.length,MAX_SKIPPED);
  assert.deepEqual(wide.initialized.skipped[0],{provider:'p',model:'x',name:'X',reason:'unauthorized'});
  assert.equal(wide.initialized.skipped[1].model,'long');
  assert.equal(wide.initialized.skipped[1].name.length,60);
  assert.equal(wide.initialized.skipped.at(-1).model,'m21');
  // A non-array `skipped` is simply absent, not an error.
  assert.equal('skipped' in readLibrary({version:1,strategies:[],pool:[],initialized:{at:1,skipped:'nope'}}).initialized,false);
});

test('default references must stay in the pool and inside the live authorization',()=>{
  assert.equal(validateDefaultRefs(strategy(),pool(a)),true);
  assert.throws(()=>validateDefaultRefs(strategy(),pool()),/不在会话池/);
  // A stale reference rejects even when no authorization list is readable.
  assert.throws(()=>validateDefaultRefs(strategy(),pool(),{authorized:null}),/不在会话池/);
  assert.throws(()=>validateDefaultRefs(strategy(),pool(a),{authorized:[b]}),/未获当前宿主授权：p\/a/);
  assert.equal(validateDefaultRefs(strategy(),pool(a),{authorized:[a,b]}),true);
  assert.equal(validateDefaultRefs(strategy(),pool(a),{authorized:null}),true);
  // Every missing route is listed with its exact provider/model.
  assert.throws(()=>validateDefaultRefs({...strategy(),type:'auto',models:[a,b],fixedProvider:'',fixedModel:''},pool(a,b),{authorized:[a]}),/未获当前宿主授权：p\/b/);
  // Availability is transient and limits are unrelated: neither is a gate here.
  assert.equal(validateDefaultRefs(strategy(),pool(a),{authorized:[a],available:[],limits:null}),true);
});

test('PR #1: card limits allow edits at capacity but refuse new entries', () => {
  const library = emptyLibrary();
  for (let i = 0; i < MAX_CARDS; i++) setCard(library, {provider:'p', model:`m${i}`}, {note:'fixture'});
  assert.equal(readCardEntries(library.cards).length, MAX_CARDS);
  setCard(library, {provider:'p', model:'m0'}, {note:'updated'});
  assert.equal(library.cards[0].note, 'updated');
  assert.throws(() => setCard(library, {provider:'p', model:'overflow'}, {note:'fixture'}), /上限/);
  assert.equal(readCardEntries(library.cards).length, MAX_CARDS);
});

test('readReasoning: Host metadata is normalized, never guessed',()=>{
  const read=readReasoning({reasoning:{efforts:[{id:' low ',name:' Low '},{id:'high'}],defaultEffort:'high'}});
  assert.deepEqual(read.efforts,[{id:'low',name:'Low'},{id:'high',name:'high'}]);
  assert.equal(read.defaultEffort,'high');
  // A default the list does not contain is dropped, never invented.
  assert.equal(readReasoning({reasoning:{efforts:[{id:'low',name:'Low'}],defaultEffort:'max'}}).defaultEffort,'');
  // Missing or broken metadata becomes the empty value.
  assert.deepEqual(readReasoning(null),noReasoning());
  assert.deepEqual(readReasoning({reasoning:{efforts:'nope'}}),noReasoning());
  // A nameless effort falls back to its id; a blank id is skipped.
  assert.deepEqual(readReasoning({reasoning:{efforts:[{id:'medium'},{id:'  '}]}}).efforts,[{id:'medium',name:'medium'}]);
  // A duplicated id is kept once.
  assert.equal(readReasoning({reasoning:{efforts:[{id:'a',name:'A'},{id:'a',name:'B'}]}}).efforts.length,1);
});

test('PR #4: the removed ceiling and host-capacity arguments never widened a gate',()=>{
  // The depth bound is the plugin's own maximum, not the Host's ceiling. The
  // `ceiling` argument was removed because nothing read it, so a value that
  // would loosen the bound must still be ignored.
  const base={authorized:[a,b],available:[a,b],hostActiveKnown:true};
  assert.throws(()=>validateForUse(strategy(),pool(a),{maxDepth:33,maxActive:2},{...base,ceiling:9999}),/无效/);
  assert.throws(()=>validateForUse(strategy(),pool(a),{maxDepth:33,maxActive:2},{...base,hostActive:9999}),/无效/);
  // The deepest accepted value is still the plugin's own maximum.
  assert.equal(validateForUse(strategy(),pool(a),{maxDepth:32,maxActive:2},{...base,ceiling:99}),true);
  // An unknown Host capacity still refuses: dropping the argument did not turn
  // "cannot confirm" into "allow".
  assert.throws(()=>validateForUse(strategy(),pool(a),{maxDepth:1,maxActive:2},{...base,hostActiveKnown:false}),/无法确认宿主/);
});

test('PR #4: the concurrency bound is the plugin own range, and the Host value never enters it',()=>{
  // F-66: the saved limits follow the Host and the admission check clamps, so
  // the saved value is checked against the plugin's own range only.
  assert.throws(()=>assertHostActive(33,{maxActiveKnown:true}),/并发子智能体数量/);
  assert.equal(assertHostActive(32,{maxActiveKnown:true}),true);
  // A Host ceiling of 4 does not tighten this bound; it clamps at admission.
  assert.equal(assertHostActive(8,{maxActiveKnown:true,maxActive:4}),true);
  // An unknown capacity still refuses.
  assert.throws(()=>assertHostActive(8,{maxActiveKnown:false}),/无法确认宿主/);
});

test('PR #4: the pool gate answers about additions only, and reports success',()=>{
  const previous=pool(a);
  // The removed third argument was the enabled strategy's snapshot. The gate
  // never read it: a removal stays allowed and the answer does not depend on
  // that snapshot.
  assert.equal(assertPoolAdditions([],previous,{authorized:[],available:[]}),true);
  // An addition still needs live authorization and availability.
  assert.throws(()=>assertPoolAdditions([...previous,b],previous,{authorized:[a],available:[a,b]}),/未获宿主授权/);
  assert.throws(()=>assertPoolAdditions([...previous,b],previous,{authorized:[a,b],available:[a]}),/当前不可用/);
});

// F-76: the global layer carries its own strategy content because the only
// strategy stores are the per-workspace libraries. These two readers are what
// the future writer will validate against.
const globalStored={id:'g1',name:'全局',type:'auto',models:[{provider:'p',model:'a'}],fixedProvider:'',fixedModel:'',strategyText:'按任务选',version:2};
test('F-76: readGlobalStrategy reads a stored strategy and rejects unusable input', () => {
  assert.equal(readGlobalStrategy(null),null,'no record means no global layer');
  assert.equal(readGlobalStrategy(undefined),null);
  const read=readGlobalStrategy(globalStored);
  assert.equal(read.name,'全局');
  assert.equal(read.type,'auto');
  assert.equal(read.version,2);
  assert.equal(read.strategyText,'按任务选');
  assert.equal(read.enabled,true,'enabled defaults to true when the field is absent');
  assert.equal(readGlobalStrategy({...globalStored,enabled:false}).enabled,false);
  // A record this build cannot trust must throw rather than half-read, so the
  // snapshot projection can turn it into "no global layer".
  assert.throws(()=>readGlobalStrategy('x'),/全局策略/);
  assert.throws(()=>readGlobalStrategy({...globalStored,type:'bogus'}),/类型无效/);
  assert.throws(()=>readGlobalStrategy({...globalStored,type:'inherit'}),/跟随类型/);
  // A legacy-flagged inherit would otherwise pass readStoredStrategy's check and
  // come back looking like a configured layer; the reader rejects it outright.
  assert.throws(()=>readGlobalStrategy({...globalStored,type:'inherit',legacy:true}),/跟随类型/);
  assert.throws(()=>readGlobalStrategy({...globalStored,version:0}),/版本/);
});
test('F-76: globalLibraryView projects the Host authorization and refuses unrunnable strategies', () => {
  const routes=[{provider:'p',model:'a'},{provider:'p',model:'b'}];
  const view=globalLibraryView(globalStored,routes);
  assert.ok(view,'an authorized candidate yields a library');
  assert.equal(view.strategies.length,1);
  assert.equal(view.strategies[0].name,'全局');
  assert.equal(view.pool.length,2,'every authorized route becomes a pool entry');
  assert.equal(view.limits,null,'the global layer borrows the Host limits');
  assert.equal(view.active.strategyId,'g1');
  assert.ok(view.active.snapshot,'the active snapshot is captured');
  // No authorization, no candidates, a pruned candidate, a disabled layer.
  assert.equal(globalLibraryView(globalStored,[]),null);
  assert.equal(globalLibraryView({...globalStored,models:[]},routes),null);
  assert.equal(globalLibraryView({...globalStored,models:[{provider:'p',model:'z'}]},routes),null,'a candidate outside the list cannot run');
  assert.equal(globalLibraryView({...globalStored,enabled:false},routes),null,'a disabled layer exposes no library');
  assert.equal(globalLibraryView(null,routes),null);
  // `inherit` is usable against any pool, so the reader must reject it itself:
  // a global layer that only follows the parent adds no layer at all.
  assert.equal(globalLibraryView({...globalStored,type:'inherit'},routes),null,'inherit is never a global layer');
  assert.equal(globalLibraryView({...globalStored,type:'inherit',enabled:true},routes),null,'enabling cannot rescue inherit');
  // A fixed target that is not in the authorized list cannot run either.
  const fixed={...globalStored,type:'fixed',models:[{provider:'p',model:'a'}],fixedProvider:'p',fixedModel:'z'};
  assert.equal(globalLibraryView(fixed,routes),null,'a target outside the list cannot run');
  const runnable={...globalStored,type:'fixed',models:[{provider:'p',model:'a'},{provider:'p',model:'b'}],fixedProvider:'p',fixedModel:'b'};
  assert.ok(globalLibraryView(runnable,routes),'a target inside the list runs');
});
