import { defineConfig } from 'vite';

// Chrome 61/62 (old Android WebViews we still support) cannot even PARSE
// import(), which would break the whole app. Lazy chunks (Road Rider's 3D
// part) are loaded through a Function made at run time instead, so only
// that one activity fails on such phones, with a friendly message.
const lazyImportForOldBrowsers = {
  name: 'pg-lazy-import',
  renderDynamicImport() {
    return {
      left: '(function(p){return new Function("p","return import(p)")(String(p).replace(/^\\.\\//,"/assets/"))})(',
      right: ')'
    };
  }
};

export default defineConfig({
  plugins: [lazyImportForOldBrowsers],
  root: 'src',
  publicDir: '../public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // Old Android browsers (Vivo/Oppo/Samsung builds on Chromium 61-79) choke on
    // ?. and ?? syntax, so compile down to what Chrome 61 / Safari 12 understand.
    target: ['es2017', 'chrome61', 'safari12'],
    cssTarget: ['chrome61', 'safari12']
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true
      }
    }
  }
});
