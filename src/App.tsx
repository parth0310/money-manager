import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { ComingNextPage } from './pages/ComingNextPage';
import { TransactionsPage } from './pages/TransactionsPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<TransactionsPage />} />
        <Route path="stats" element={<ComingNextPage title="Stats" />} />
        <Route path="accounts" element={<ComingNextPage title="Accounts" />} />
        <Route path="more" element={<ComingNextPage title="More" />} />
        <Route
          path="entry/new"
          element={<ComingNextPage title="Add entry" />}
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
