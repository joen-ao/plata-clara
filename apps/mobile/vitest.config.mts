import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const REGISTRY = '@react-native/assets-registry/registry';
const local = (path: string) => fileURLToPath(new URL(`node_modules/${path}`, import.meta.url));

// Los dibujos SVG se prueban con su versión web, como el resto de la pantalla.
export default defineConfig({
  plugins: [
    {
      name: 'sin-recursos-nativos',
      enforce: 'pre',
      resolveId: (id) => (id === REGISTRY ? `\0${REGISTRY}` : null),
      load: (id) => (id === `\0${REGISTRY}` ? 'export const getAssetByID = () => undefined;' : null),
    },
  ],
  resolve: {
    extensions: ['.web.js', '.mjs', '.js', '.ts', '.tsx', '.json'],
    alias: [{ find: /^react-native-svg$/, replacement: local('react-native-svg/lib/module/index.js') }],
  },
  test: { server: { deps: { inline: ['react-native-svg'] } } },
});
