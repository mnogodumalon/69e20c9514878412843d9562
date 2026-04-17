import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import { WorkflowPlaceholders } from '@/components/WorkflowPlaceholders';
import AdminPage from '@/pages/AdminPage';
import KundenPage from '@/pages/KundenPage';
import LeistungenPage from '@/pages/LeistungenPage';
import ZeiterfassungPage from '@/pages/ZeiterfassungPage';
import AngebotePage from '@/pages/AngebotePage';
import RechnungenPage from '@/pages/RechnungenPage';
// <custom:imports>
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ActionsProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<><div className="mb-8"><WorkflowPlaceholders /></div><DashboardOverview /></>} />
              <Route path="kunden" element={<KundenPage />} />
              <Route path="leistungen" element={<LeistungenPage />} />
              <Route path="zeiterfassung" element={<ZeiterfassungPage />} />
              <Route path="angebote" element={<AngebotePage />} />
              <Route path="rechnungen" element={<RechnungenPage />} />
              <Route path="admin" element={<AdminPage />} />
              {/* <custom:routes> */}
              {/* </custom:routes> */}
            </Route>
          </Routes>
        </ActionsProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}
