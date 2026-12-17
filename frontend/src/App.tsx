import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { VisitTracker } from '@/components/VisitTracker';
import { GlobalBubbles } from '@/components/GlobalBubbles';
import { HomePage } from '@/pages/HomePage';
import { StoryPage } from '@/pages/StoryPage';
import { ViewerPage } from '@/pages/ViewerPage';
import { MuseumPage } from '@/pages/MuseumPage';
import { NewsPage } from '@/pages/NewsPage';
import { VirtualPage } from '@/pages/VirtualPage';
import { GamePage } from '@/pages/GamePage';
import { JigsawPage } from '@/pages/JigsawPage';
import { QuizPage } from '@/pages/QuizPage';
import { SurveyPage } from '@/pages/SurveyPage';
import { LoadingScreen } from '@/components/LoadingScreen';
import { BASE } from '@/utils/base';

// หน้า Admin โหลดแยกไฟล์ ผู้เข้าชมทั่วไปไม่ต้องโหลดโค้ดส่วนนี้
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));

export default function App() {
  return (
    <BrowserRouter basename={BASE || undefined}>
      <VisitTracker />
      <GlobalBubbles />
      <Suspense fallback={<LoadingScreen progress={0} />}>
        <Routes>
          {/* เปิดเว็บแล้วเข้านิทรรศการเสมือน (3 มิติ) ทันที — หน้าข้อมูลเดิม (เส้นเวลา · เรื่องเล่า · ข่าว) อยู่ที่ /home */}
          <Route path="/" element={<Navigate to="/exhibition/rambhai-exhibition" replace />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/history" element={<Navigate to="/home?go=milestones" replace />} />
          <Route path="/story/:key" element={<StoryPage />} />
          <Route path="/building" element={<Navigate to="/museum?go=building" replace />} />
          <Route path="/surroundings" element={<Navigate to="/museum?go=surroundings" replace />} />
          <Route path="/museum" element={<MuseumPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:id" element={<NewsPage />} />
          <Route path="/virtual" element={<VirtualPage />} />
          <Route path="/exhibition/:slug" element={<ViewerPage />} />
          <Route path="/game" element={<GamePage />} />
          <Route path="/jigsaw" element={<JigsawPage />} />
          <Route path="/quiz" element={<QuizPage />} />
          <Route path="/survey" element={<SurveyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
