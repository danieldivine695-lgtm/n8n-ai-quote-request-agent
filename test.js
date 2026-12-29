// Runs the workflow logic on sample data with mocked Claude answers. Run: node test.js
const assert = require('assert');
const L = require('./logic');

const answer = (data, stop = 'end_turn') => ({ type: 'message', stop_reason: stop,
  content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(data) }] });
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ' + name); };

test('readClaude handles errors, refusals and schema failures', () => {
  assert.equal(L.readClaude({ type: 'error', error: { message: 'overloaded' } }).ok, false);
  assert.equal(L.readClaude(answer({}, 'refusal')).problem, 'Claude declined this request');
  assert.equal(L.readClaude(answer({}, 'schema_enforcement_failed')).ok, false);
  assert.equal(L.readClaude(answer({}, 'max_tokens')).problem, 'Answer was cut off');
  assert.deepEqual(L.readClaude(answer({ a: 1 })).data, { a: 1 });
});
test('claudeBody adds a PDF document block and structured output format', () => {
  const b = L.claudeBody({ model: 'claude-opus-5-6', system: 's', user: 'u', schema: { type: 'object' }, pdfBase64: 'QUJD' });
  assert.equal(b.messages[0].content[0].type, 'document');
  assert.equal(b.output_config.format.type, 'json_schema');
  assert.equal(b.fallbacks, 'default');
});

const QS = { COMPANY: 'Northline Equipment', TODAY: '2026-12-23', MAX_LINES: 15, HUBSPOT_PIPELINE: 'default',
  STAGE_NEW: 'appointmentscheduled', STAGE_WAITING: 'qualifiedtobuy', SIGNATURE: 'Sales team' };
const email = { id: 'm1', threadId: 't1', subject: 'Quote for pallet jacks', from_email: 'Ops@Acme.com', from_name: 'Dana Cole', text: '...' };
const full = { is_quote_request: true, customer: { name: 'Dana Cole', company: 'Acme Ltd', email: null, phone: '+1 555 0100' },
  items: [{ product: 'Manual pallet jack 2.5t', sku: 'PJ-25', quantity: 4, unit: null }], deadline: '2027-01-15',
  delivery_location: '12 Dock Rd, Leeds', missing_details: [], confidence: 'high', unclear_reason: null };

test('complete request becomes a HubSpot deal and a draft for the rep', () => {
  const p = L.planQuote(email, L.readClaude(answer(full)), QS);
  assert.equal(p.route, 'draft_for_rep');
  assert.equal(p.contact.email, 'ops@acme.com');
  assert.equal(p.contact.lastname, 'Cole');
  assert.equal(p.deal.dealstage, 'appointmentscheduled');
  assert.match(p.draft.body, /4 x Manual pallet jack 2.5t \(PJ-25\)/);
  assert.equal(p.draft.subject, 'Re: Quote for pallet jacks');
});
test('missing quantity, date and address make a question draft', () => {
  const d = Object.assign({}, full, { items: [{ product: 'Scissor lift', sku: null, quantity: null, unit: null }], deadline: null, delivery_location: null });
  const p = L.planQuote(email, L.readClaude(answer(d)), QS);
  assert.equal(p.route, 'ask_customer');
  assert.deepEqual(p.missing, ['Quantity for Scissor lift', 'The date you need the equipment by', 'Delivery address']);
  assert.equal(p.deal.dealstage, 'qualifiedtobuy');
});
test('unclear or failed extractions go to a person', () => {
  const low = Object.assign({}, full, { confidence: 'low', unclear_reason: 'Mixes a complaint with a quote' });
  assert.equal(L.planQuote(email, L.readClaude(answer(low)), QS).route, 'to_person');
  const fail = L.planQuote(email, L.readClaude(answer({}, 'refusal')), QS);
  assert.equal(fail.route, 'to_person');
  assert.match(fail.alert.body, /Claude declined/);
});
test('non-quote emails are only logged', () => {
  assert.equal(L.planQuote(email, L.readClaude(answer(Object.assign({}, full, { is_quote_request: false }))), QS).route, 'not_quote');
});

// Every schema must use additionalProperties: false on objects (required by structured outputs).
test('schemas follow structured-output rules', () => {
  const walk = (s, path) => {
    if (s.type === 'object' || (Array.isArray(s.type) && s.type.includes('object'))) {
      assert.equal(s.additionalProperties, false, path);
      assert.deepEqual(Object.keys(s.properties).sort(), s.required.slice().sort(), path);
      Object.entries(s.properties).forEach(([k, v]) => walk(v, path + '.' + k));
    }
    if (s.items) walk(s.items, path + '[]');
    assert.ok(!('nullable' in s), path);
  };
  walk(L.quoteSchema(), 'answer');
});

test('the workflow file is wired correctly, switched off and holds no saved credential', () => {
  const wf = require('./workflow.json');
  const names = new Set(wf.nodes.map((n) => n.name));
  assert.equal(names.size, wf.nodes.length, 'step names are unique');
  assert.equal(wf.active, false);
  for (const [from, outputs] of Object.entries(wf.connections)) {
    assert.ok(names.has(from), 'unknown step ' + from);
    for (const target of outputs.main.flat()) assert.ok(names.has(target.node), 'unknown step ' + target.node);
  }
  for (const n of wf.nodes) for (const c of Object.values(n.credentials || {})) assert.equal(c.id, null, n.name + ' carries a saved credential');
});

console.log('\n' + passed + ' tests passed');
