import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { useAuthInit } from '../hooks/useAuthInit';
import { platform } from '../platform/platform';
import { useSettingsStore } from '../store/useSettingsStore';
import { LandingPage } from '../features/landing/LandingPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { GamesLobbyPage } from '../features/games/lobby/GamesLobbyPage';
import { ColourGamePage } from '../features/games/colour/ColourGamePage';
import { BigSmallGamePage } from '../features/games/big-small/BigSmallGamePage';
import { NumberGamePage } from '../features/games/number/NumberGamePage';
import { LuckySpinPage } from '../features/games/lucky-spin/LuckySpinPage';
import { ScratchCardPage } from '../features/games/scratch-card/ScratchCardPage';
import { LuckyDrawPage } from '../features/games/lucky-draw/LuckyDrawPage';
import { DiceGamePage } from '../features/games/dice/DiceGamePage';
import { ReactionGamePage } from '../features/games/reaction/ReactionGamePage';
import { MemoryMatchPage } from '../features/games/memory-match/MemoryMatchPage';
import { NumberPuzzlePage } from '../features/games/number-puzzle/NumberPuzzlePage';
import { HistoryPage } from '../features/history/HistoryPage';
import { LeaderboardPage } from '../features/leaderboard/LeaderboardPage';
import { RewardsPage } from '../features/rewards/RewardsPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { SettingsPage } from '../features/profile/SettingsPage';
import { LegalPage } from '../features/legal/LegalPage';
import { AdminLoginPage } from '../admin/AdminLoginPage';
import { AdminDashboardPage } from '../admin/AdminDashboardPage';

function AppRoutes() {
  useAuthInit();
  const navigate = useNavigate();
  const location = useLocation();
  const pathnameRef = useRef(location.pathname);
  const theme = useSettingsStore((s) => s.theme);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    platform
      .init(() => {
        const rootRoutes = ['/', '/dashboard', '/login'];
        if (!rootRoutes.includes(pathnameRef.current)) {
          navigate(-1);
          return true;
        }
        return false;
      })
      .then((fn) => {
        cleanup = fn;
      });
    return () => {
      cleanup?.();
    };
  }, [navigate]);

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/legal/privacy" element={<LegalPage type="privacy" />} />
      <Route path="/legal/terms" element={<LegalPage type="terms" />} />

      {/* Protected Player Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games"
        element={
          <ProtectedRoute>
            <GamesLobbyPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/colour"
        element={
          <ProtectedRoute>
            <ColourGamePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/big-small"
        element={
          <ProtectedRoute>
            <BigSmallGamePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/number"
        element={
          <ProtectedRoute>
            <NumberGamePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/lucky-spin"
        element={
          <ProtectedRoute>
            <LuckySpinPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/scratch-card"
        element={
          <ProtectedRoute>
            <ScratchCardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/lucky-draw"
        element={
          <ProtectedRoute>
            <LuckyDrawPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/dice"
        element={
          <ProtectedRoute>
            <DiceGamePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/reaction"
        element={
          <ProtectedRoute>
            <ReactionGamePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/memory-match"
        element={
          <ProtectedRoute>
            <MemoryMatchPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/games/number-puzzle"
        element={
          <ProtectedRoute>
            <NumberPuzzlePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <HistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/leaderboard"
        element={
          <ProtectedRoute>
            <LeaderboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/rewards"
        element={
          <ProtectedRoute>
            <RewardsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />

      {/* Separate Admin Routes */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute requireAdmin>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
export default App;
