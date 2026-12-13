import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import Dashboard from './pages/Dashboard';
import Entropy from './pages/Entropy';
import Guide from './pages/Guide';
import InputData from './pages/InputData';
import Results from './pages/Results';
import TOPSIS from './pages/TOPSIS';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="input" element={<InputData />} />
        <Route path="entropy" element={<Entropy />} />
        <Route path="topsis" element={<TOPSIS />} />
        <Route path="results" element={<Results />} />
        <Route path="guide" element={<Guide />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
