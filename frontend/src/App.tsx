import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { VisitTracker } from '@/components/VisitTracker';
import { HomePage } from '@/pages/HomePage';
import { ViewerPage } from '@/pages/ViewerPage';
import { MuseumPage } from '@/pages/MuseumPage';
import { NewsPage } from '@/pages/NewsPage';
import { VirtualPage } from '@/pages/VirtualPage';
import { GamePage } from '@/pages/GamePage';
import { QuizPage } from '@/pages/QuizPage';
import { SurveyPage } from '@/pages/SurveyPage';
import { LoadingScreen } from '@/components/LoadingScreen';

// หน้า Admin โหลดแยกไฟล์ ผู้เข้าชมทั่วไปไม่ต้องโหลดโค้ดส่วนนี้
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));

export default function App() {
  return (
    <BrowserRouter>
      <VisitTracker />
      <Suspense fallback={<LoadingScreen progress={0} />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/museum" element={<MuseumPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:id" element={<NewsPage />} />
          <Route path="/virtual" element={<VirtualPage />} />
          <Route path="/exhibition/:slug" element={<ViewerPage />} />
          <Route path="/game" element={<GamePage />} />
          <Route path="/quiz" element={<QuizPage />} />
          <Route path="/survey" element={<SurveyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
