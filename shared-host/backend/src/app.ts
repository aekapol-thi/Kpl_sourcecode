import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { config } from './config';
import { router } from './routes';
import { installRouter } from './routes/install';
import { installGuard } from './middleware/installGuard';
import { requestContext } from './middleware/requestContext';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

/**
 * หน้าเว็บ (frontend ที่ build แล้ว) อยู่ในโฟลเดอร์ public/ ข้างแอปนี้
 * ให้ Node.js ตัวเดียวเสิร์ฟทั้งหน้าเว็บและ API — โฟลเดอร์เดียว โดเมนเดียว (เหมาะกับ shared hosting)
 */
const PUBLIC_DIR = path.join(process.cwd(), 'public');

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'wasm-unsafe-eval'", 'https://www.gstatic.com'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://i.ytimg.com'],
          mediaSrc: ["'self'", 'blob:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", 'https://www.gstatic.com'],
          workerSrc: ["'self'", 'blob:'],
          // วิดีโอ YouTube ในแผงข้อมูลชิ้นงาน
          frameSrc: ['https://www.youtube.com', 'https://www.youtube-nocookie.com'],
          objectSrc: ["'none'"],
        },
      },
    })
  );
  app.use(compression());
  app.use(
    cors((req, cb) => {
      const origin = req.header('origin');
      let sameOrigin = false;
      try {
        sameOrigin = Boolean(origin) && new URL(origin!).host === req.get('host');
      } catch {
        /* origin ไม่ใช่ URL ที่ถูกต้อง */
      }
      // หน้าเว็บกับ API อยู่โดเมนเดียวกันเสมอในโหมดโฟลเดอร์เดียว — อนุญาตทันทีไม่ต้องตั้ง CORS_ORIGINS
      // (เบราว์เซอร์ส่ง Origin มากับไฟล์ JS/CSS แบบ module แม้เป็นโดเมนเดียวกัน)
      const allowed =
        !origin || sameOrigin || config.corsOrigins.includes(origin) || config.corsOrigins.includes('*');
      // origin อื่น: ไม่ใส่ CORS header (เบราว์เซอร์บล็อกเอง) แทนการโยน error ที่กลายเป็น 500
      cb(null, { origin: allowed, credentials: true });
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(requestContext);

  // ---------- ตัวติดตั้ง (เข้าถึงได้เสมอ ไม่ผ่าน installGuard) ----------
  app.use('/api/install', installRouter);
  // อ้างอิงจาก process.cwd() (root ของแอป) ไม่ใช่ __dirname ที่อยู่ใน dist/ — กันต้อง copy โฟลเดอร์นี้เข้า dist/ ทุกครั้งที่ build
  // express.static ทำให้ /install แสดง index.html และเสิร์ฟ /install/app.js ได้ในตัว (ไม่ติด CSP inline-script ของ helmet)
  app.use('/install', express.static(path.join(process.cwd(), 'install-ui')));

  // ---------- ปิดกั้นแอปจริงจนกว่าจะติดตั้งเสร็จ (เหมือน WordPress) ----------
  app.use(installGuard);

  app.use('/api', router);

  // ---------- หน้าเว็บ (frontend) ----------
  if (fs.existsSync(path.join(PUBLIC_DIR, 'index.html'))) {
    app.use(
      express.static(PUBLIC_DIR, {
        index: 'index.html',
        setHeaders: (res, filePath) => {
          const name = path.basename(filePath);
          if (name === 'sw.js' || name === 'registerSW.js' || name === 'index.html') {
            // service worker / หน้าแรก ห้าม cache ไม่งั้นอัปเดตเวอร์ชันใหม่ไม่เข้า
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            // ไฟล์ใน assets/ มี hash ในชื่อ cache ได้ยาว
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );

    // React Router: ทุก path ที่ไม่ใช่ไฟล์จริงและไม่ใช่ /api ให้ตอบ index.html (รีเฟรชหน้า /exhibition/... ได้)
    app.get(/^\/(?!api(\/|$)).*/, (req, res, next) => {
      // ขอไฟล์ที่ไม่มีอยู่จริง (.png/.js) หรือ dotfile (.env/.git) → 404 ปกติ ไม่ตอบ index.html
      if (path.extname(req.path) || /\/\./.test(req.path)) return next();
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
