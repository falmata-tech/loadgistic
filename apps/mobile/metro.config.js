const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Temporary shared pure-domain source while installs retain separate lockfiles.
// No parent workspace or other application directory is watched.
config.watchFolders = [...config.watchFolders, path.resolve(__dirname, '../../src/lib')];
// Shared hooks must resolve React from the same install as the native renderer.
// Metro's extraNodeModules map is a fallback after hierarchical resolution.
const mobileEntry = path.join(__dirname, 'index.ts');
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, specifier, platform) => {
 const resolve = defaultResolveRequest ?? context.resolveRequest;
 const fromMobile = specifier === 'react' || specifier.startsWith('react/');
 return resolve(fromMobile ? {...context, originModulePath: mobileEntry} : context, specifier, platform);
};
// Keep the mobile validation fallback for installs without root dependencies.
config.resolver.extraNodeModules = {
 ...config.resolver.extraNodeModules,
 zod: path.dirname(require.resolve('zod/package.json', { paths: [__dirname] })),
};
if (process.env.LOADGISTIC_WEB_PREVIEW === '1') {
 const {localPreviewProxy}=require('./scripts/local-preview-proxy.cjs');
 const enhance=config.server?.enhanceMiddleware;
 config.server={...config.server,enhanceMiddleware:(middleware,server)=>localPreviewProxy(enhance?enhance(middleware,server):middleware)};
}
module.exports = config;
