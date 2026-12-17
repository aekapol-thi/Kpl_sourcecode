"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const config_1 = require("./config");
const routes_1 = require("./routes");
const install_1 = require("./routes/install");
const installGuard_1 = require("./middleware/installGuard");
const installIpGuard_1 = require("./middleware/installIpGuard");
const requestContext_1 = require("./middleware/requestContext");
const errorHandler_1 = require("./middleware/errorHandler");
/**
 * หน้าเว็บ (frontend ที่ build แล้ว) อยู่ในโฟลเดอร์ public/ ข้างแอปนี้
 * ให้ Node.js ตัวเดียวเสิร์ฟทั้งหน้าเว็บและ API — โฟลเดอร์เดียว โดเมนเดียว (เหมาะกับ shared hosting)
 */
const PUBLIC_DIR = node_path_1.default.join(process.cwd(), 'public');
function createApp() {
    const app = (0, express_1.default)();
    app.set('trust proxy', 1);
    // ---------- โฟลเดอร์ย่อย (เช่น https://โดเมน/kpl/) ----------
    // ตัด /kpl ออกจาก URL ก่อนเข้า route ทั้งหมด → รับได้ทั้ง /kpl/api/... (proxy ไม่ตัด prefix) และ /api/... (proxy ตัด prefix ให้แล้ว)
    // ตั้งชื่อโฟลเดอร์ด้วย BASE_PATH ใน .env (ค่าเริ่มต้น /kpl · ตั้งเป็น / เพื่อปิด)
    const basePath = (process.env.BASE_PATH ?? '/kpl').replace(/[/]+$/, '');
    if (basePath) {
        app.use((req, res, next) => {
            if (req.url === basePath || req.url.startsWith(basePath + '?')) {
                return res.redirect(301, basePath + '/' + req.url.slice(basePath.length));
            }
            if (req.url.startsWith(basePath + '/')) {
                req.url = req.url.slice(basePath.length) || '/';
            }
            next();
        });
    }
    app.use((0, helmet_1.default)({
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
    }));
    app.use((0, compression_1.default)());
    app.use((0, cors_1.default)((req, cb) => {
        const origin = req.header('origin');
        let sameOrigin = false;
        try {
            sameOrigin = Boolean(origin) && new URL(origin).host === req.get('host');
        }
        catch {
            /* origin ไม่ใช่ URL ที่ถูกต้อง */
        }
        // หน้าเว็บกับ API อยู่โดเมนเดียวกันเสมอในโหมดโฟลเดอร์เดียว — อนุญาตทันทีไม่ต้องตั้ง CORS_ORIGINS
        // (เบราว์เซอร์ส่ง Origin มากับไฟล์ JS/CSS แบบ module แม้เป็นโดเมนเดียวกัน)
        const allowed = !origin || sameOrigin || config_1.config.corsOrigins.includes(origin) || (config_1.config.env !== 'production' && config_1.config.corsOrigins.includes('*'));
        // origin อื่น: ไม่ใส่ CORS header (เบราว์เซอร์บล็อกเอง) แทนการโยน error ที่กลายเป็น 500
        cb(null, { origin: allowed, credentials: true });
    }));
    app.use(express_1.default.json({ limit: '1mb' }));
    app.use(requestContext_1.requestContext);
    // ---------- ตัวติดตั้ง (เข้าถึงได้เสมอ ไม่ผ่าน installGuard) ----------
    app.use(['/api/install', '/install'], installIpGuard_1.installIpGuard);
    app.use('/api/install', install_1.installRouter);
    // อ้างอิงจาก process.cwd() (root ของแอป) ไม่ใช่ __dirname ที่อยู่ใน dist/ — กันต้อง copy โฟลเดอร์นี้เข้า dist/ ทุกครั้งที่ build
    // express.static ทำให้ /install แสดง index.html และเสิร์ฟ /install/app.js ได้ในตัว (ไม่ติด CSP inline-script ของ helmet)
    app.use('/install', express_1.default.static(node_path_1.default.join(process.cwd(), 'install-ui')));
    // ---------- ปิดกั้นแอปจริงจนกว่าจะติดตั้งเสร็จ (เหมือน WordPress) ----------
    app.use(installGuard_1.installGuard);
    app.use('/api', routes_1.router);
    // ---------- หน้าเว็บ (frontend) ----------
    if (node_fs_1.default.existsSync(node_path_1.default.join(PUBLIC_DIR, 'index.html'))) {
        app.use(express_1.default.static(PUBLIC_DIR, {
            index: 'index.html',
            setHeaders: (res, filePath) => {
                const name = node_path_1.default.basename(filePath);
                if (name === 'sw.js' || name === 'registerSW.js' || name === 'index.html') {
                    // service worker / หน้าแรก ห้าม cache ไม่งั้นอัปเดตเวอร์ชันใหม่ไม่เข้า
                    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
                }
                else if (filePath.includes(`${node_path_1.default.sep}assets${node_path_1.default.sep}`)) {
                    // ไฟล์ใน assets/ มี hash ในชื่อ cache ได้ยาว
                    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
                }
                else if (/[\\/](images|models)[\\/]/.test(filePath)) {
                    // ภาพนิทรรศการ / โมเดล 3 มิติ: ชื่อไฟล์ไม่มี hash แต่เปลี่ยนไม่บ่อย — cache 7 วัน ผู้เข้าชมครั้งที่สองโหลดเร็วขึ้นมาก
                    res.setHeader('Cache-Control', 'public, max-age=604800');
                }
            },
        }));
        // React Router: ทุก path ที่ไม่ใช่ไฟล์จริงและไม่ใช่ /api ให้ตอบ index.html (รีเฟรชหน้า /exhibition/... ได้)
        app.get(/^\/(?!api(\/|$)).*/, (req, res, next) => {
            // ขอไฟล์ที่ไม่มีอยู่จริง (.png/.js) หรือ dotfile (.env/.git) → 404 ปกติ ไม่ตอบ index.html
            if (node_path_1.default.extname(req.path) || /\/\./.test(req.path))
                return next();
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.sendFile(node_path_1.default.join(PUBLIC_DIR, 'index.html'));
        });
    }
    app.use(errorHandler_1.notFoundHandler);
    app.use(errorHandler_1.errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map