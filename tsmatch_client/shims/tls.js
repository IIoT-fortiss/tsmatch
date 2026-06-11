// Stub for Node.js `tls` module. Not used in React Native WebSocket transport path.
module.exports = {
  connect: () => { throw new Error('tls.connect is not supported in React Native'); },
  createServer: () => {},
  TLSSocket: class TLSSocket {},
};
