import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KundenPage from '@/pages/KundenPage';
import LeistungenPage from '@/pages/LeistungenPage';
import ZeiterfassungPage from '@/pages/ZeiterfassungPage';
import AngebotePage from '@/pages/AngebotePage';
import RechnungenPage from '@/pages/RechnungenPage';
import AngebotErstellenPage from '@/pages/intents/AngebotErstellenPage';
import RechnungErstellenPage from '@/pages/intents/RechnungErstellenPage';
// <custom:imports>
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ActionsProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardOverview />} />
              <Route path="kunden" element={<KundenPage />} />
              <Route path="leistungen" element={<LeistungenPage />} />
              <Route path="zeiterfassung" element={<ZeiterfassungPage />} />
              <Route path="angebote" element={<AngebotePage />} />
              <Route path="rechnungen" element={<RechnungenPage />} />
              <Route path="admin" element={<AdminPage />} />
              <Route path="intents/angebot-erstellen" element={<AngebotErstellenPage />} />
              <Route path="intents/rechnung-erstellen" element={<RechnungErstellenPage />} />
              {/* <custom:routes> */}
              {/* </custom:routes> */}
            </Route>
          </Routes>
        </ActionsProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}
