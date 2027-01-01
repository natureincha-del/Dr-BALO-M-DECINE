import React from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { AppLayout } from './components/Layout.tsx';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AccountPage, FaqPage, SettingsPage } from './pages/AccountAndSettings.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CasesPage } from './pages/CasesPage.tsx';
import { CaseSolvePage } from './pages/CaseSolvePage.tsx';
import {
  DashboardPage,
  DownloadsPage,
  FavoritesPage,
  VideosPage,
} from './pages/DashboardAndLibrary.tsx';
import { EsmeraldaPage } from './pages/EsmeraldaPage.tsx';
import { EvolutionPage } from './pages/EvolutionPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { SpecialtiesPage, SpecialtyDetailPage } from './pages/SpecialtiesPage.tsx';
import { MockExamPage, TrainingPage } from './pages/TrainingPage.tsx';
import { UniversityPage } from './pages/UniversityPage.tsx';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Erreur inattendue' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F8FD] flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 text-center space-y-4">
            <h1 className="text-xl font-extrabold text-[#0A2351]">Une erreur est survenue</h1>
            <p className="text-xs text-slate-600 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F96A1B] text-white text-sm font-bold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Recharger la page</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRouter() {
  const { route, loadingCatalog, catalogError, refreshCatalog } = useApp();

  if (loadingCatalog) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-[#1557B0]" />
        <p className="text-sm font-medium">Chargement de DR BALO MÉDECINE...</p>
      </div>
    );
  }

  if (catalogError) {
    return (
      <div className="max-w-lg mx-auto my-12 px-4">
        <div className="bg-white border border-red-200 rounded-2xl p-6 text-center space-y-3">
          <h2 className="text-lg font-bold text-[#0A2351]">Connexion au serveur indisponible</h2>
          <p className="text-sm text-red-700">{catalogError}</p>
          <button
            type="button"
            onClick={() => refreshCatalog()}
            className="px-5 py-2.5 rounded-lg bg-[#0A2351] text-white text-sm font-semibold cursor-pointer"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  switch (route) {
    case 'home':
      return <HomePage />;
    case 'specialties':
      return <SpecialtiesPage />;
    case 'specialty-detail':
      return <SpecialtyDetailPage />;
    case 'cases':
      return <CasesPage />;
    case 'case-solve':
      return <CaseSolvePage />;
    case 'videos':
      return <VideosPage />;
    case 'training':
      return <TrainingPage />;
    case 'mock-exam':
      return <MockExamPage />;
    case 'university':
      return <UniversityPage />;
    case 'esmeralda':
      return <EsmeraldaPage />;
    case 'dashboard':
      return <DashboardPage />;
    case 'evolution':
      return <EvolutionPage />;
    case 'favorites':
      return <FavoritesPage />;
    case 'downloads':
      return <DownloadsPage />;
    case 'account':
      return <AccountPage />;
    case 'settings':
      return <SettingsPage />;
    case 'faq':
      return <FaqPage />;
    case 'about':
      return <AboutPage />;
    case 'admin':
      return <AdminPage />;
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppLayout>
          <AppRouter />
        </AppLayout>
      </AppProvider>
    </ErrorBoundary>
  );
}
