import { Navigate, Route, Routes } from 'react-router';
import { HelloPage } from './pages/HelloPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HelloPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
