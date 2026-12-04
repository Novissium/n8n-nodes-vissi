// Runs the compiled nodes against a real Vissi (VISSI_BASE_URL, KEY) with a minimal stand-in for n8n's context.
const { Vissi } = require('../dist/nodes/Vissi/Vissi.node.js');
const { VissiTrigger } = require('../dist/nodes/Vissi/VissiTrigger.node.js');

const credentials = { accessKey: process.env.KEY, baseUrl: process.env.VISSI_BASE_URL };
const staticData = {};

const context = (params, mode = 'trigger') => ({
  getCredentials: async () => credentials,
  getNode: () => ({ name: 'Vissi', type: 'n8n-nodes-vissi.vissi', typeVersion: 1, parameters: {} }),
  getInputData: () => [{ json: {} }],
  getNodeParameter: (name, i, fallback) => (name in params ? params[name] : fallback),
  continueOnFail: () => false,
  getMode: () => mode,
  getWorkflowStaticData: () => staticData,
  helpers: {
    returnJsonArray: (data) => (Array.isArray(data) ? data : [data]).map((json) => ({ json })),
    constructExecutionMetaData: (items) => items,
    async httpRequestWithAuthentication(name, options) {
      const url = new URL(options.url);
      Object.entries(options.qs || {}).forEach(([k, v]) => url.searchParams.set(k, v));
      const res = await fetch(url, {
        method: options.method,
        headers: { ...options.headers, Authorization: `Bearer ${credentials.accessKey}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      const body = await res.json();
      if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.response = { body }; e.httpCode = String(res.status); throw e; }
      return body;
    },
  },
});

const run = async (params) => (await new Vissi().execute.call(context(params)))[0].map((i) => i.json);

(async () => {
  const channels = await new Vissi().methods.loadOptions.getChannels.call(context({}));
  console.log('channels:', channels);
  const created = await run({ resource: 'post', operation: 'create', channelIds: [channels[0].value], text: 'Draft from n8n', when: 'draft', additionalFields: {} });
  console.log('create:', created[0].id, created[0].message, created[0].is_draft);
  console.log('get:', (await run({ resource: 'post', operation: 'get', postId: created[0].id }))[0].text);
  console.log('getAll drafts:', (await run({ resource: 'post', operation: 'getAll', status: 'drafts', limit: 10 })).map((p) => p.id));
  console.log('channels getAll:', (await run({ resource: 'channel', operation: 'getAll' })).map((c) => c.name));
  const trigger = new VissiTrigger();
  console.log('trigger manual:', JSON.stringify(await trigger.poll.call(context({ event: 'drafts' }, 'manual')))?.slice(0, 80));
  console.log('trigger first run:', await trigger.poll.call(context({ event: 'drafts' })));
  await run({ resource: 'post', operation: 'create', channelIds: [channels[0].value], text: 'Second draft from n8n', when: 'draft', additionalFields: {} });
  const fired = await trigger.poll.call(context({ event: 'drafts' }));
  console.log('trigger new:', fired && fired[0].map((i) => i.json.text));
  console.log('trigger again:', await trigger.poll.call(context({ event: 'drafts' })));
  console.log('delete:', JSON.stringify(await run({ resource: 'post', operation: 'delete', postId: created[0].id })).slice(0, 120));
  try { await run({ resource: 'post', operation: 'get', postId: 99999 }); } catch (e) { console.log('unknown id error:', e.message); }
  try { await run({ resource: 'post', operation: 'create', channelIds: [channels[0].value], text: 'Now', when: 'now', additionalFields: {} }); } catch (e) { console.log('publish refused/notes:', e.message); }
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
