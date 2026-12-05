import { defineConfig } from 'vite';

import react from '@vitejs/plugin-react';

import tailwindcss from '@tailwindcss/vite';

const disableHmrClientConnect = () => ({
  name: 'disable-hmr-client-connect',
  apply: 'serve',
  enforce: 'post',
  transform(code, id) {
    if (id.includes('vite/dist/client/client.mjs')) {
      return code.replace(
        'transport.connect(createHMRHandler(handleMessage));',
        '/* HMR disabled in preview environment */'
      );
    }
    return null;
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), disableHmrClientConnect()],
  server: {
    hmr: false,
    ws: false,
  },
});
