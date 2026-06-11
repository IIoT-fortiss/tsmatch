const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const path = require('path');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    // mqtt v5's Node.js build requires built-ins (url, net, tls, dns, fs) that
    // Metro cannot resolve. We keep the normal mqtt resolution (Node build, which
    // has the correct CJS export shape) and shim the missing built-ins with
    // React-Native-compatible stubs. mqtt uses WebSocket transport in RN, so the
    // net/tls/dns code paths are never executed at runtime.
    extraNodeModules: {
      url:    path.resolve(__dirname, 'shims/url.js'),
      net:    path.resolve(__dirname, 'shims/net.js'),
      tls:    path.resolve(__dirname, 'shims/tls.js'),
      dns:    path.resolve(__dirname, 'shims/dns.js'),
      fs:     path.resolve(__dirname, 'shims/fs.js'),
      assert: path.resolve(__dirname, 'shims/assert.js'),
      util:   path.resolve(__dirname, 'shims/util.js'),
      // Already-installed polyfills for these built-ins:
      stream: path.resolve(__dirname, 'node_modules/readable-stream'),
      events: path.resolve(__dirname, 'node_modules/events'),
      buffer: path.resolve(__dirname, 'node_modules/buffer'),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
