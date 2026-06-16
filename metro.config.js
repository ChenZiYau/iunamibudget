const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Allow Drizzle migration .sql files to be imported (paired with
// babel-plugin-inline-import in babel.config.js).
config.resolver.sourceExts.push('sql');

// expo-sqlite's web backend imports wa-sqlite.wasm; let Metro bundle .wasm as
// an asset so the web build resolves it.
config.resolver.assetExts.push('wasm');

// expo-sqlite on web uses SharedArrayBuffer, which the browser only exposes in a
// cross-origin-isolated, secure context (localhost counts). Send the COOP/COEP
// headers from the dev server so the web preview can open the database.
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => (req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    return middleware(req, res, next);
  },
};

module.exports = config;
