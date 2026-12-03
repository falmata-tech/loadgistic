import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const require = createRequire(import.meta.url);
const config = require('../metro.config.js');
const sharedHook = fileURLToPath(new URL('../../../src/lib/use-directory-navigation.ts', import.meta.url));

test('shared hooks and the native renderer resolve the same React entry points', () => {
  for (const specifier of ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime']) {
    const result = config.resolver.resolveRequest({
      originModulePath: sharedHook,
      resolveRequest(context, requested, platform) {
        assert.equal(platform, 'android');
        assert.equal(requested, specifier);
        return createRequire(context.originModulePath).resolve(requested);
      },
    }, specifier, 'android');
    assert.equal(result, require.resolve(specifier));
  }
});

test('the mobile resolver preserves the shared origin for other requests', () => {
  const context = {
    originModulePath: sharedHook,
    resolveRequest(observed, specifier, platform) {
      assert.equal(observed, context);
      assert.equal(specifier, './transporter-directory-filters');
      assert.equal(platform, 'web');
      return {type: 'empty'};
    },
  };
  assert.deepEqual(
    config.resolver.resolveRequest(context, './transporter-directory-filters', 'web'),
    {type: 'empty'},
  );
});
