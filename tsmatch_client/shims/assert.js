// Stub for Node.js `assert` module. Only the subset used by mqtt/socks is implemented.
function assert(value, message) {
  if (!value) { throw new Error(message || 'Assertion failed'); }
}
assert.ok = assert;
assert.strictEqual = (a, b, msg) => { if (a !== b) throw new Error(msg || `${a} !== ${b}`); };
assert.deepEqual = (a, b, msg) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg || 'Deep equal failed');
};
assert.throws = (fn, msg) => {
  try { fn(); } catch (e) { return; }
  throw new Error(msg || 'Expected function to throw');
};
assert.doesNotThrow = (fn, msg) => {
  try { fn(); } catch (e) { throw new Error(msg || `Function threw: ${e.message}`); }
};
module.exports = assert;
