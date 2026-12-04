import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,validatePolicy,selectRoute,checkAdmission,renderContext,executionEvidence,readJudgeAnswer} from '../policy.js';
const a={provider:'p',model:'a'}, b={provider:'p',model:'b'};
const policy=(mode='auto')=>({...defaults(2,[a,b]),enabled:true,mode,fixedProvider:'p',fixedModel:'a'});
test('default is off and does not inject',()=>assert.equal(renderContext({revision:0,policy:defaults()}),''));
test('validated policy keeps exact ids and unknown cost',()=>assert.equal(validatePolicy(policy(),2,[a,b]).models[0].cost,'unknown'));
test('unauthorized route rejects activation',()=>assert.throws(()=>validatePolicy(policy(),2,[a]),/未获/));
test('duplicate route rejects',()=>{const p=policy();p.models.push(p.models[0]);assert.throws(()=>validatePolicy(p,2,[a,b]),/重复/);});
test('cannot exceed host depth',()=>assert.throws(()=>validatePolicy(policy(),1,[a,b]),/递归深度/));
test('fractional and negative quotas reject',()=>{for(const n of [-1,1.5,NaN])assert.throws(()=>validatePolicy({...policy(),maxDepth:n},2,[a,b]));});
test('zero depth is accepted',()=>assert.equal(validatePolicy({...policy(),maxDepth:0},2,[a,b]).maxDepth,0));
test('strategy and scene size bounded',()=>assert.throws(()=>validatePolicy({...policy(),strategyText:'x'.repeat(2001)},2,[a,b]),/过长/));
test('unknown fields reject',()=>assert.throws(()=>validatePolicy({...policy(),overrideAuthorization:true},2,[a,b]),/未知/));
test('fixed route must be selected',()=>assert.throws(()=>validatePolicy({...policy('fixed'),fixedModel:'z'},2,[a,b]),/固定模型/));
test('auto requires explicit pair',()=>{assert.throws(()=>selectRoute(policy(),a),/显式/);assert.throws(()=>selectRoute(policy(),a,{provider:'p'}),/成对/);});
test('auto chooses exact authorized route',()=>assert.deepEqual(selectRoute(policy(),a,b),b));
test('inherit can follow parent outside explicit list',()=>assert.deepEqual(selectRoute(policy('inherit'),{provider:'parent',model:'x'}),{provider:'parent',model:'x'}));
test('fixed and inherit never silently replace explicit models',()=>{assert.throws(()=>selectRoute(policy('fixed'),a,b),/冲突/);assert.throws(()=>selectRoute(policy('inherit'),a,b),/不允许/);});
test('admission checks absolute depth and resident count',()=>{assert.throws(()=>checkAdmission(policy(),a,a,3,0,4),/深度/);assert.throws(()=>checkAdmission({...policy(),maxActive:1},a,a,1,1,2),/并发/);});
test('native route mismatch rejects instead of parameter rewriting',()=>assert.throws(()=>checkAdmission(policy('fixed'),b,a,1,0,2),/delegate_with_policy/));
test('an inheriting fork child is admitted without widening the subset',()=>{
  const p={...policy(),models:[{...policy().models[1]}]};
  assert.doesNotThrow(()=>checkAdmission(p,a,a,1,0,2,null,{inheritsParentContext:true}));
  assert.throws(()=>checkAdmission(p,a,a,1,0,2),/delegate_with_policy/);
  assert.throws(()=>checkAdmission(p,{provider:'p',model:'c'},a,1,0,2,null,{inheritsParentContext:true}),/delegate_with_policy/);
  assert.throws(()=>checkAdmission(p,a,a,3,0,2,null,{inheritsParentContext:true}),/深度/);
  assert.throws(()=>checkAdmission({...policy('fixed'),fixedModel:'b'},a,a,1,0,2,null,{inheritsParentContext:true}),/delegate_with_policy/);
});
test('context contains identifiers version scenario and limits',()=>{const p=policy();p.models[0].scenarios='边界复核';const s=renderContext({revision:3,policy:p},{authorized:[a,b],ceiling:2});for(const word of ['v3','边界复核','delegate_with_policy','最大绝对深度=2'])assert.ok(s.includes(word));});
test('injection excludes revoked candidates',()=>{const s=renderContext({revision:1,policy:policy()},{authorized:[a]});assert.ok(!s.includes('"model":"b"'));});
test('host-sourced injection announces the live list instead of a missing snapshot',()=>{const s=renderContext({revision:1,policy:policy()},{authorized:[a,b],authorizationSource:'host'});assert.match(s,/候选来源=宿主当前授权/);assert.match(s,/实时显示/);assert.ok(!s.includes('未固化快照'));});
test('session-sourced injection still labels the official snapshot',()=>{const s=renderContext({revision:1,policy:policy()},{authorized:[a],authorizationSource:'session'});assert.match(s,/候选来源=本会话官方授权快照/);});
test('fork seed is not child response evidence',()=>{const s={};const e={seq:2,type:'assistant/message',data:{message:{source:a}}};assert.equal(executionEvidence(s,e,3),s);});
test('request header alone is not actual response',()=>{const s=executionEvidence({}, {seq:2,type:'request/header',data:{header:{config:a}}});assert.equal(s.actual,undefined);assert.deepEqual(s.requested,a);});
test('actual route derives from assistant source, not self-report text',()=>{const s=executionEvidence({}, {seq:3,type:'assistant/message',data:{message:{source:b,content:[{type:'text',text:'I am model A'}]}}});assert.deepEqual(s.actual,b);});

test('readJudgeAnswer: only a whole object is read, and null is a refusal',()=>{
  assert.deepEqual(readJudgeAnswer('{"provider":"a","model":"b"}'),{provider:'a',model:'b'});
  assert.deepEqual(readJudgeAnswer('```json\n{"provider":"a","model":"b"}\n```'),{provider:'a',model:'b'});
  assert.deepEqual(readJudgeAnswer('The answer is {"provider":"a","model":"b"}.'),{provider:'a',model:'b'});
  // Trailing prose or a second object cannot break the parse.
  assert.deepEqual(readJudgeAnswer('{"provider":"a","model":"b"} and {"other":1}'),{provider:'a',model:'b'});
  // A bare null is the model's own refusal, not a parse failure.
  assert.equal(readJudgeAnswer('null'),null);
  assert.equal(readJudgeAnswer(''),null);
  assert.equal(readJudgeAnswer('no object here'),null);
  assert.equal(readJudgeAnswer('{"provider":'),null);
  // A brace inside a string does not end the object early.
  assert.deepEqual(readJudgeAnswer('{"provider":"a{b","model":"c}"}'),{provider:'a{b',model:'c}'});
});
