import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/mcp-server.js', import.meta.url));
const modern = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientInfo': { name: 'nymrel-first-run', version: '1.0.0' },
  'io.modelcontextprotocol/clientCapabilities': {}
};
const client = { name: 'nymrel-first-run', version: '1.0.0' };
const args = { name: 'nymrel_a2ui_render', arguments: {
  title: 'First-run example', summary: 'A synthetic card; no action is taken.',
  fields: [], actions: ['Close']
} };
const rpc = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
try {
  for (const mode of ['initialize-era', 'modern']) {
    const v = mode === 'modern';
    const messages = [
      v ? rpc(1, 'server/discover', { _meta: modern }) :
          rpc(1, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: client }),
      ...(v ? [] : [{ jsonrpc: '2.0', method: 'notifications/initialized' }]),
      rpc(2, 'tools/list', v ? { _meta: modern } : {}),
      rpc(3, 'tools/call', v ? { ...args, _meta: modern } : args)
    ];
    const child = spawn(process.execPath, [cli, '--stdio'], {
      stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
      env: Object.fromEntries(['PATH', 'SystemRoot', 'WINDIR'].filter(k => process.env[k]).map(k => [k, process.env[k]]))
    });
    const replies = [];
    await new Promise((resolve, reject) => {
      let failed = false;
      let stderr = '';
      const timer = setTimeout(() => fail(new Error('timed out waiting for the stdio server')), 8000);
      function fail(error) {
        if (failed) return;
        failed = true;
        clearTimeout(timer);
        child.kill();
        reject(error);
      }
      child.on('error', fail);
      child.stdin.on('error', fail);
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-8192); });
      function send(message) {
        child.stdin.write(JSON.stringify(message) + '\n');
      }
      const pending = messages.filter(m => m.id !== undefined);
      createInterface({ input: child.stdout, crlfDelay: Infinity }).on('line', line => {
        if (failed) return;
        try {
          const reply = JSON.parse(line);
          const expected = pending[replies.length];
          assert.ok(expected && reply.id === expected.id && reply.jsonrpc === '2.0' && reply.result && !reply.error,
            mode + ': invalid or uncorrelated JSON-RPC reply');
          replies.push(reply);
          if (replies.length === 1 && !v) send(messages[1]);
          if (replies.length === pending.length) child.stdin.end();
          else send(pending[replies.length]);
        } catch (error) { fail(error); }
      });
      child.once('close', code => {
        clearTimeout(timer);
        if (failed) return;
        if (code !== 0 || replies.length !== pending.length) {
          reject(new Error(mode + ': incomplete stdio session' + (stderr.includes('ERR_MODULE_NOT_FOUND') ? '; run the build first' : '')));
          return;
        }
        resolve();
      });
      send(pending[0]);
    });
    const [discovery, list, call] = [1, 2, 3].map(id => replies.find(r => r.id === id).result);
    if (v) assert.ok(discovery.supportedVersions.includes('2026-07-28'));
    else assert.equal(discovery.protocolVersion, '2025-11-25');
    assert.ok(list.tools.some(t => t.name === args.name));
    assert.notEqual(call.isError, true);
    assert.equal(JSON.parse(call.content.find(i => i.type === 'text').text).header.title, args.arguments.title);
    console.log('PASS ' + mode + ': handshake, tools/list, first tool result.');
  }
} catch (error) {
  console.error('First-run check failed: ' + error.message);
  process.exitCode = 1;
}
