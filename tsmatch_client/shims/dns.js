// Stub for Node.js `dns` module. Not used in React Native.
module.exports = {
  lookup: (hostname, opts, cb) => {
    if (typeof opts === 'function') { cb = opts; }
    if (cb) cb(new Error('dns.lookup is not supported in React Native'));
  },
};
