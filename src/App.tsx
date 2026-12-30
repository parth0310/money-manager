import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { ToastProvider } from './components/Toast';
import { BookGate } from './data/BookGate';
import { BookProvider } from './data/BookProvider';
import { AuthGate } from './features/auth/AuthGate';
import { TransactionsPage } from './pages/TransactionsPage';

// Every screen except the first one is loaded only when it is opened.
const EntryPage = lazy(async () => ({
  default: (await import('./pages/EntryPage')).EntryPage,
}));
const SearchPage = lazy(async () => ({
  default: (await import('./pages/SearchPage')).SearchPage,
}));
const StatsPage = lazy(async () => ({
  default: (await import('./pages/StatsPage')).StatsPage,
}));
const CategoryStatsPage = lazy(async () => ({
  default: (await import('./pages/CategoryStatsPage')).CategoryStatsPage,
}));
const AccountsPage = lazy(async () => ({
  default: (await import('./pages/AccountsPage')).AccountsPage,
}));
const AccountPage = lazy(async () => ({
  default: (await import('./pages/AccountPage')).AccountPage,
}));
const AccountFormPage = lazy(async () => ({
  default: (await import('./pages/AccountFormPage')).AccountFormPage,
}));
const MorePage = lazy(async () => ({
  default: (await import('./pages/MorePage')).MorePage,
}));
const MyAccountPage = lazy(async () => ({
  default: (await import('./pages/MyAccountPage')).MyAccountPage,
}));
const CategoriesPage = lazy(async () => ({
  default: (await import('./pages/CategoriesPage')).CategoriesPage,
}));
const CategoryFormPage = lazy(async () => ({
  default: (await import('./pages/CategoryFormPage')).CategoryFormPage,
}));
const BudgetFormPage = lazy(async () => ({
  default: (await import('./pages/BudgetFormPage')).BudgetFormPage,
}));
const RepeatingPage = lazy(async () => ({
  default: (await import('./pages/RepeatingPage')).RepeatingPage,
}));
const RepeatingFormPage = lazy(async () => ({
  default: (await import('./pages/RepeatingFormPage')).RepeatingFormPage,
}));
const BookmarksPage = lazy(async () => ({
  default: (await import('./pages/BookmarksPage')).BookmarksPage,
}));
const SplitwisePage = lazy(async () => ({
  default: (await import('./pages/SplitwisePage')).SplitwisePage,
}));
const ReviewPage = lazy(async () => ({
  default: (await import('./pages/ReviewPage')).ReviewPage,
}));
const ExportPage = lazy(async () => ({
  default: (await import('./pages/ExportPage')).ExportPage,
}));
const BackupPage = lazy(async () => ({
  default: (await import('./pages/BackupPage')).BackupPage,
}));

export function App() {
  return (
    <AuthGate>
      <BookProvider>
        <ToastProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="more/account" element={<MyAccountPage />} />
              <Route element={<BookGate />}>
                <Route index element={<TransactionsPage />} />
                <Route path="search" element={<SearchPage />} />
                <Route path="entry/new" element={<EntryPage />} />
                <Route path="entry/:id" element={<EntryPage />} />
                <Route path="stats" element={<StatsPage />} />
                <Route
                  path="stats/:categoryId"
                  element={<CategoryStatsPage />}
                />
                <Route
                  path="stats/budget/:categoryId"
                  element={<BudgetFormPage />}
                />
                <Route path="accounts" element={<AccountsPage />} />
                <Route path="accounts/new" element={<AccountFormPage />} />
                <Route path="accounts/:id" element={<AccountPage />} />
                <Route path="accounts/:id/edit" element={<AccountFormPage />} />
                <Route path="more" element={<MorePage />} />
                <Route path="more/categories" element={<CategoriesPage />} />
                <Route
                  path="more/categories/new"
                  element={<CategoryFormPage />}
                />
                <Route
                  path="more/categories/:id"
                  element={<CategoryFormPage />}
                />
                <Route path="more/repeating" element={<RepeatingPage />} />
                <Route
                  path="more/repeating/new"
                  element={<RepeatingFormPage />}
                />
                <Route
                  path="more/repeating/:id"
                  element={<RepeatingFormPage />}
                />
                <Route path="more/bookmarks" element={<BookmarksPage />} />
                <Route path="more/splitwise" element={<SplitwisePage />} />
                <Route path="more/splitwise/:id" element={<ReviewPage />} />
                <Route path="more/export" element={<ExportPage />} />
                <Route path="more/backup" element={<BackupPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </BookProvider>
    </AuthGate>
  );
}
