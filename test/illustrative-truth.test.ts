import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MCPServer } from '../src/server.js';
import { executeQuote } from '../src/tools/quoteTool.js';
import { executeUcpAudit } from '../src/tools/ucpAuditTool.js';
const vectors = JSON.parse(readFileSync(new URL('../../test/fixtures/illustrative-truth-vectors.json', import.meta.url), 'utf8')) as {name:string;tool:string;args:Record<string,unknown>;status:string;amount?:number;code?:string;target?:string|null}[];
for (const v of vectors) test(v.name, async () => {
  const server = new MCPServer();
  const response = await server.handleRequest({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:v.tool,arguments:v.args}});
  assert.equal(response?.error, undefined);
  const raw = response?.result?.content[0].text;
  const value = JSON.parse(raw);
  assert.equal(value.status,v.status);
  assert.equal(value.purchaseAuthorized,false);
  if(v.status==='estimate'){
    assert.equal(response?.result?.isError,false);
    assert.equal(value.pricing.estimatedCost,v.amount);
    assert.equal(value.paymentTerms,null);
    assert.equal(value.paymentPerformed,false);
    assert.equal(value.leadCaptured,false);
    assert.equal(value.durableReceipt,false);
    assert.equal(value.quoteStatus,'ILLUSTRATIVE_ESTIMATE_NOT_A_BINDING_QUOTE');
  }else{
    assert.equal(response?.result?.isError,true);assert.equal(value.code,v.code);assert.equal(value.retryable,false);
    assert.equal(value.pricing,undefined);
    if(v.status==='unknown'){
      if(Object.hasOwn(v,'target')) assert.equal(value.target,v.target);
      assert.equal(value.overallScore,null);assert.equal(value.auditTimestamp,null);
      assert.equal(value.networkFetchPerformed,false);assert.equal(value.commerceReadiness,'NOT_ASSESSED_NO_PAGE_FETCH');
      assert.equal(value.findings.length,7);assert.ok(value.findings.every((x:{status:string})=>x.status==='UNVERIFIED_TEMPLATE'));
      assert.equal(value.recommendations.length,0);
    }
  }
  assert.doesNotMatch(raw,/READY_FOR_AUTONOMOUS_PURCHASING|fixture=not-real/);
});
test('numeric nonfinite values rejected at direct structured boundary',async()=>{
  for (const n of [Infinity,NaN,-Infinity]) assert.equal((await executeQuote({featuresCount:n})).isError,true);
});
test('repeated local estimate identity stable without durable effect',async()=>{
  const a=JSON.parse((await executeQuote({featuresCount:0})).content[0].text!);
  const b=JSON.parse((await executeQuote({featuresCount:0})).content[0].text!);
  const c=JSON.parse((await executeQuote({})).content[0].text!);
  assert.equal(a.quoteId,b.quoteId);assert.notEqual(a.quoteId,c.quoteId);assert.equal(a.durableReceipt,false);
});
test('audit fixture payload not returned and fetch prohibited',async()=>{
  const saved=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('network forbidden')};
  try{const r=await executeUcpAudit({html:'dummy-fixture-not-to-return'});assert.equal(r.isError,true);assert.doesNotMatch(r.content[0].text!,/dummy-fixture-not-to-return/);assert.equal(calls,0)}finally{globalThis.fetch=saved}
});
