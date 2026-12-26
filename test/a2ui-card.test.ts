import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MCPServer } from '../src/server.js';
type Vector = {name:string;args:Record<string,unknown>;ok:boolean;attributes?:unknown[];actions?:string[];badge?:string};
const vectors = JSON.parse(readFileSync(new URL('../../test/fixtures/a2ui-card-vectors.json', import.meta.url), 'utf8')) as Vector[];
for(const v of vectors) test('A2UI: '+v.name, async()=>{
  const r = await new MCPServer().handleRequest({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'nymrel_a2ui_render',arguments:v.args}});
  assert.equal(r?.error,undefined);
  const d=JSON.parse(r?.result?.content[0].text);
  assert.equal(d.executionAuthorized,false);
  assert.equal(d.actionExecuted,false);
  assert.equal(r?.result?.isError,!v.ok);
  if(!v.ok){assert.equal(d.code,'INVALID_CARD_ARGUMENTS');assert.equal(d.retryable,false);assert.equal(d.actions,undefined);return;}
  assert.equal(d.type,'a2ui.card.decision');assert.equal(d.schemaVersion,'0.8.0');
  assert.equal(d.evidenceStatus,'CALLER_SUPPLIED_PRESENTATION_ONLY');
  assert.equal(d.header.title,v.args.title);assert.equal(d.header.badge,v.badge);
  assert.equal(d.body.summary,v.args.summary);assert.deepEqual(d.body.attributes,v.attributes);
  assert.deepEqual(d.actions.map((a:{label:string})=>a.label),v.actions);
  assert.deepEqual(d.actions.map((a:{id:string})=>a.id),v.actions?.map((_,i)=>'act-'+(i+1)));
});
