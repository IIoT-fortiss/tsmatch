// Stub for Node.js `util` module. Covers the subset used by mqtt.
module.exports = {
  inherits: (ctor, superCtor) => {
    ctor.super_ = superCtor;
    Object.setPrototypeOf(ctor.prototype, superCtor.prototype);
  },
  promisify: (fn) => (...args) => new Promise((resolve, reject) => {
    fn(...args, (err, ...result) => {
      if (err) { reject(err); } else { resolve(result.length === 1 ? result[0] : result); }
    });
  }),
  inspect: (obj) => JSON.stringify(obj),
  format: (fmt, ...args) => {
    let i = 0;
    return String(fmt).replace(/%[sdifjoO%]/g, (m) => {
      if (m === '%%') return '%';
      return args[i++] !== undefined ? String(args[i - 1]) : m;
    });
  },
  debuglog: () => () => {},
  deprecate: (fn) => fn,
  types: {
    isNativeError: (v) => v instanceof Error,
  },
};
