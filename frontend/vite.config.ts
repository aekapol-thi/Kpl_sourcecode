import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

// เว็บจริงอยู่ในโฟลเดอร์ย่อย https://kingprajadhipokmuseum.com/kpl/ → build ใช้ base '/kpl/'
// (เปลี่ยนได้ด้วย VITE_BASE เช่น VITE_BASE=/ เพื่อวางที่รากโดเมน) · dev server ใช้ '/'
export default defineConfig(({ command }) => {
  const raw = process.env.VITE_BASE ?? (command === 'build' ? '/kpl/' : '/');
  const base = raw.replace(/[/]+$/, '') + '/';
  const B = base === '/' ? '' : base.slice(0, -1);
  // รหัสรุ่นของการบิลด์ครั้งนี้ — หน้าเว็บใช้เทียบกับ build.txt เพื่อล้างแคชเองเมื่อมีรุ่นใหม่ (src/utils/autoUpdate.ts)
  const buildId = 'b' + Date.now().toString(36);
  return {
  base,
  define: { __BUILD_ID__: JSON.stringify(buildId) },
  plugins: [
    react(),
    {
      name: 'build-id',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'build.txt', source: buildId });
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: "เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7",
        short_name: 'Queen Rambhai Barni',
        description: 'Virtual 3D exhibition — In honour of Queen Rambhai Barni',
        theme_color: '#67203e',
        background_color: '#67203e',
        display: 'fullscreen',
        orientation: 'landscape',
        start_url: base,
        scope: base,
        id: base,
        icons: [
          { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
          { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // โมเดล 3D และเท็กซ์เจอร์ก้อนใหญ่ — ต้องขยายลิมิตของ precache
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // หน้าติดตั้ง (/install) และ API เป็นของ backend ไม่ใช่หน้าเว็บ React
        // ห้าม service worker ตอบ index.html แทน ไม่งั้น React Router จะเด้งกลับหน้าแรก
        navigateFallbackDenylist: [new RegExp(`^${B}/install`), new RegExp(`^${B}/api/`)],
        runtimeCaching: [
          {
            // โมเดล/เท็กซ์เจอร์: cache-first เพราะไม่ค่อยเปลี่ยนและโหลดหนัก
            // วิดีโอยาว (/videos/) ไม่ผ่านแคชนี้ — เบราว์เซอร์ต้องขอเป็นช่วง (Range) เพื่อเลื่อนดูได้และไม่โหลดทั้งไฟล์
            urlPattern: ({ url }) => !url.pathname.startsWith(`${B}/videos/`) && /\.(?:glb|gltf|bin|ktx2|hdr|jpg|jpeg|png|webp|mp3|mp4)$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'exhibition-assets',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            // ข้อมูลนิทรรศการ: network-first แต่ยังเปิดออฟไลน์ได้
            urlPattern: /\/api\/(exhibitions|rooms|exhibits|tours|translations)/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'exhibition-api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom', 'react-router-dom'],
          i18n: ['i18next', 'react-i18next', 'i18next-browser-languagedetector'],
        },
      },
    },
  },
  };
});
