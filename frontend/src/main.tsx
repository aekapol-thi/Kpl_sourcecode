import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { store } from '@/store';
import { startAutoUpdate } from '@/utils/autoUpdate';
import '@/i18n';
// ฟอนต์ Bai Jamjuree ฝังในตัวเว็บ (ไม่ต้องโหลดจาก Google — ใช้ได้ภายใต้ความปลอดภัยของเซิร์ฟเวอร์และออฟไลน์ได้)
import '@fontsource/bai-jamjuree/400.css';
import '@fontsource/bai-jamjuree/500.css';
import '@fontsource/bai-jamjuree/600.css';
import '@fontsource/bai-jamjuree/700.css';
import '@/styles/global.css';
import '@/styles/story.css';
import '@/styles/museum-building.css';
import '@/styles/games.css';
import '@/styles/games-fx.css';
import '@/styles/timeline.css';
import '@/styles/theme-page.css';
import '@/styles/theme-slide.css';

/**
 * ป้ายและข้อความในฉาก 3 มิติถูกวาดลงผืนผ้าใบ (canvas) ตอนสร้างฉาก — ต้องรอฟอนต์โหลดก่อน
 * ไม่งั้นจะวาดด้วยฟอนต์สำรอง (รอไม่เกิน 2.5 วินาที ถ้าช้าให้แสดงต่อไป)
 */
const fontsReady = Promise.race([
  Promise.all(
    ['400', '500', '600', '700'].flatMap((w) => [
      document.fonts.load(`${w} 24px "Bai Jamjuree"`, 'กขคABC'),
      document.fonts.load(`${w} 24px "Bai Jamjuree"`, 'รำไพพรรณี abc 123'),
    ])
  ).catch(() => undefined),
  new Promise((resolve) => setTimeout(resolve, 2500)),
]);

startAutoUpdate();

void fontsReady.then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </React.StrictMode>
  );
});
