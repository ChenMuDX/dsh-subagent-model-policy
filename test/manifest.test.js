import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {apply} from '../index.js';
const root=new URL('../',import.meta.url);
test('manifest includes patch, Host, Client and localized display resources',()=>{const m=JSON.parse(readFileSync(new URL('package.json',root),'utf8'));for(const p of ['./index.js','./client.js','./policy.js','./management.js',m.dsh.bundle.patch,m.exports['./icon'],'locale/zh.json','locale/en.json','README_en.md'])assert.ok(existsSync(new URL(p,root)),p);for(const lang of ['zh','en']){const d=JSON.parse(readFileSync(new URL(`locale/${lang}.json`,root),'utf8'));assert.ok(d.meta.title&&d.meta.description);}assert.equal(m.name,'@lienze/dsh-subagent-model-policy');assert.ok(m.files.includes('policy.js'));assert.ok(m.files.includes('management.js'));});
test('original SVG is a bounded, self-contained vector',()=>{const s=readFileSync(new URL('icon.svg',root),'utf8');assert.ok(s.length<262144);assert.ok(s.includes('viewBox="0 0 64 64"'));assert.ok(!/script|href|foreignObject/u.test(s));});
// The Client half injects `slots`, which `@deepseek-ai/dsh-client-ui-renderer`
// provides; `ui-slots` stopped providing that service when it became an
// `immediately` dynamic plugin package. Declaring the provider keeps a lean
// composition from mounting this bundle without `ctx.slots`.
test('client declaration names the packages that provide every injected Client service',()=>{const m=JSON.parse(readFileSync(new URL('package.json',root),'utf8'));const injected=m.dsh.client.inject;assert.ok(injected.includes('@deepseek-ai/dsh-client-ui-renderer'),'the slots provider must be declared');assert.ok(injected.includes('@deepseek-ai/dsh-client-ui-sidebar-right'),'sidebarRight and sidebarRightTabs come from sidebar-right');assert.ok(injected.includes('@deepseek-ai/dsh-api-remotes'),'remote and remote.commands come from api-remotes');assert.equal(m.dsh.client.platform,'web');assert.equal(m.dsh.client.immediately,true);});
