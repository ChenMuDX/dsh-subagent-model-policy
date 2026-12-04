import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {apply} from '../index.js';
const root=new URL('../',import.meta.url);
test('manifest includes patch, Host, Client and localized display resources',()=>{const m=JSON.parse(readFileSync(new URL('package.json',root),'utf8'));for(const p of ['./index.js','./client.js','./policy.js','./management.js',m.dsh.bundle.patch,m.exports['./icon'],'locale/zh.json','locale/en.json','README_en.md'])assert.ok(existsSync(new URL(p,root)),p);for(const lang of ['zh','en']){const d=JSON.parse(readFileSync(new URL(`locale/${lang}.json`,root),'utf8'));assert.ok(d.meta.title&&d.meta.description);}assert.equal(m.name,'@lienze/dsh-subagent-model-policy');assert.ok(m.files.includes('policy.js'));assert.ok(m.files.includes('management.js'));});
test('original SVG is a bounded, self-contained vector',()=>{const s=readFileSync(new URL('icon.svg',root),'utf8');assert.ok(s.length<262144);assert.ok(s.includes('viewBox="0 0 64 64"'));assert.ok(!/script|href|foreignObject/u.test(s));});
