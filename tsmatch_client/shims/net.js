// Stub for Node.js `net` module. mqtt falls back to WebSocket transport in React Native
// so the TCP socket APIs are never called at runtime.
module.exports = {
  connect: () => { throw new Error('net.connect is not supported in React Native'); },
  createConnection: () => { throw new Error('net.createConnection is not supported in React Native'); },
  Socket: class Socket {},
  Server: class Server {},
  createServer: () => {},
};
