import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './components/AppShell';
import Dashboard from './pages/Dashboard';
import Charts from './pages/Charts';
import Entropy from './pages/Entropy';
import Guide from './pages/Guide';
import InputData from './pages/InputData';
import Login from './pages/Login';
import Questionnaires from './pages/Questionnaires';
import PublicSurvey from './pages/PublicSurvey';
import Results from './pages/Results';
import TOPSIS from './pages/TOPSIS';
import { useAuth } from './context/AuthContext';

function ProtectedRoute() {
  const { isAuthenticated, loading, error } = useAuth();
  const location = useLocation();

  if (loading) {
    return <main className="grid min-h-screen place-items-center text-light-on-surface dark:text-dark-on-surface">Memeriksa sesi...</main>;
  }
  if (error && !isAuthenticated) {
    return <main role="alert" className="grid min-h-screen place-items-center px-6 text-center text-light-error dark:text-dark-error">{error}</main>;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/survey/:questionnaireId" element={<PublicSurvey />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="input" element={<InputData />} />
          <Route path="charts" element={<Charts />} />
          <Route path="questionnaires" element={<Questionnaires />} />
          <Route path="entropy" element={<Entropy />} />
          <Route path="topsis" element={<TOPSIS />} />
          <Route path="results" element={<Results />} />
          <Route path="guide" element={<Guide />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
