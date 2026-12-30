import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  Download,
  Globe,
  GraduationCap,
  Heart,
  HelpCircle,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  Menu,
  PlaySquare,
  Settings,
  ShieldCheck,
  Stethoscope,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { UI_TEXT } from '../lib/i18n.ts';
import { AppRoute } from '../types.ts';

const STUDENT_SIDEBAR_ROUTES: AppRoute[] = [
  'dashboard',
  'favorites',
  'downloads',
  'account',
  'settings',
  'admin',
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { lang, setLang, route, navigate, user, profile, userRole, signInWithGoogle } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = UI_TEXT[lang];

  const primaryNav: { id: AppRoute; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t.nav.home, icon: <Home className="w-4 h-4" /> },
    { id: 'cases', label: t.nav.cases, icon: <Stethoscope className="w-4 h-4" /> },
    { id: 'training', label: t.nav.training, icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'videos', label: t.nav.videos, icon: <PlaySquare className="w-4 h-4" /> },
  ];

  const showSidebar = STUDENT_SIDEBAR_ROUTES.includes(route);

  const sidebarItems: { id: AppRoute; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'favorites', label: t.nav.favorites, icon: <Heart className="w-4 h-4" /> },
    { id: 'downloads', label: t.nav.downloads, icon: <Download className="w-4 h-4" /> },
    { id: 'account', label: t.nav.account, icon: <User className="w-4 h-4" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-4 h-4" /> },
    ...(userRole === 'SUPER_ADMIN' || userRole === 'admin' || userRole === 'editor'
      ? [{ id: 'admin' as AppRoute, label: t.nav.admin, icon: <ShieldCheck className="w-4 h-4" /> }]
      : []),
  ];

  const handleNav = (id: AppRoute) => {
    navigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="app-canvas min-h-screen flex flex-col text-[#0A2351]">
      {/* Official Top Navigation Bar faithful to DR BALO mockup */}
      <header className="sticky top-0 z-40 bg-[#E6F0FC]/92 backdrop-blur-md border-b border-[#AFC7E5]/80 shadow-sm">
        <div className="max-w-[1440px] mx-auto flex items-stretch justify-between">
          {/* Left Brand Zone with official DR BALO logo */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 px-4 sm:px-6 py-2 hover:bg-[#DCEAF9]/80 transition-colors shrink-0 cursor-pointer select-none"
            aria-label="DR BALO MÉDECINE"
          >
            <img
              src="/assets/aistudio/IMG-20261230-WA7106_0fe32c17.jpg"
              alt="Logo officiel DR BALO MÉDECINE"
              className="h-10 sm:h-12 w-auto object-contain mix-blend-multiply"
              referrerPolicy="no-referrer"
            />
          </button>

          {/* Right Deep Navy Navigation Bar (Desktop) */}
          <div className="hidden lg:flex flex-1 items-center justify-between gap-4 bg-gradient-to-r from-[#0A2351] via-[#0E316C] to-[#134791] text-white px-6 rounded-bl-[24px]">
            <nav className="flex items-center gap-1 xl:gap-2">
              {primaryNav.map((item) => {
                const active =
                  route === item.id ||
                  (item.id === 'cases' && (route === 'case-solve' || route === 'specialties' || route === 'specialty-detail')) ||
                  (item.id === 'training' && route === 'mock-exam');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#1557B0] text-white'
                        : 'text-blue-100 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleNav('downloads')}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === 'downloads'
                    ? 'bg-[#1557B0] text-white'
                    : 'text-blue-100 hover:text-white hover:bg-white/10'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>{t.nav.resources}</span>
              </button>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {/* Language Switcher */}
              <button
                type="button"
                onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-blue-100 hover:text-white border border-white/20 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={lang === 'fr' ? 'Switch to English' : 'Passer en français'}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang.toUpperCase()}</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => handleNav('account')}
                  className="flex items-center gap-2 px-3.5 py-1.5 text-sm font-medium bg-white/10 hover:bg-white/20 border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#F96A1B]" />
                  <span className="max-w-[130px] truncate">{profile?.displayName || user.email?.split('@')[0]}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    signInWithGoogle().catch(() => {
                      handleNav('account');
                    });
                  }}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold bg-[#F96A1B] hover:bg-[#E0580E] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t.nav.login}</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex lg:hidden items-center gap-2 px-3">
            <button
              type="button"
              onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
              className="px-2.5 py-2 text-xs font-bold text-[#0A2351] border border-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2.5 rounded-lg bg-[#0A2351] text-white hover:bg-[#0F306B] shrink-0"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-[#0A2351] text-white border-t border-white/10 px-4 py-4 space-y-1">
            {[
              ...primaryNav,
              { id: 'specialties' as AppRoute, label: t.nav.specialties, icon: <Activity className="w-4 h-4" /> },
              { id: 'favorites' as AppRoute, label: t.nav.favorites, icon: <Heart className="w-4 h-4" /> },
              { id: 'downloads' as AppRoute, label: t.nav.resources, icon: <Download className="w-4 h-4" /> },
              { id: 'faq' as AppRoute, label: t.nav.faq, icon: <HelpCircle className="w-4 h-4" /> },
              { id: 'about' as AppRoute, label: t.nav.about, icon: <Info className="w-4 h-4" /> },
              { id: 'settings' as AppRoute, label: t.nav.settings, icon: <Settings className="w-4 h-4" /> },
              ...(userRole === 'SUPER_ADMIN' || userRole === 'admin' || userRole === 'editor'
                ? [{ id: 'admin' as AppRoute, label: t.nav.admin, icon: <ShieldCheck className="w-4 h-4" /> }]
                : []),
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                  route === item.id ? 'bg-[#1557B0] text-white' : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            <div className="pt-3 border-t border-white/15">
              <button
                type="button"
                onClick={() => handleNav('account')}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F96A1B] text-white text-sm font-semibold"
              >
                <User className="w-4 h-4" />
                <span>{user ? profile?.displayName || t.nav.account : t.nav.login}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area (with optional student sidebar for personal workspace) */}
      <div className="flex-1 w-full">
        {showSidebar ? (
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 flex flex-col lg:flex-row gap-6">
            <aside className="lg:w-64 shrink-0">
              <div className="surface-glass rounded-xl p-3 lg:sticky lg:top-24">
                <p className="px-3 py-2 text-xs font-semibold text-slate-500">
                  {lang === 'fr' ? 'Espace étudiant' : 'Student workspace'}
                </p>
                <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                  {sidebarItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        route === item.id
                          ? 'bg-[#0A2351] text-white'
                          : 'text-slate-700 hover:bg-[#EBF3FC] hover:text-[#0A2351]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </nav>
                <div className="hidden lg:block mt-4 pt-4 border-t border-slate-100 px-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleNav('faq')}
                    className="w-full flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-[#0A2351] py-1 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{t.nav.faq}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('about')}
                    className="w-full flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-[#0A2351] py-1 cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>{t.nav.about}</span>
                  </button>
                </div>
              </div>
            </aside>
            <main className="flex-1 min-w-0">{children}</main>
          </div>
        ) : (
          <main>{children}</main>
        )}
      </div>

      {/* Official Navy Footer Bar with ECG motif */}
      <footer className="mt-12 bg-gradient-to-r from-[#081C42] via-[#0A2351] to-[#113D7E] text-white border-t-2 border-[#38BDF8]/40">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-5 border-b border-white/10">
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="flex items-center gap-3 text-center md:text-left cursor-pointer"
            >
              <img
                src="/assets/aistudio/IMG-20261230-WA1541_2c1f4d17.jpg"
                alt="Icône DR BALO"
                className="w-10 h-10 rounded-full object-cover bg-white p-0.5 shrink-0"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="font-bold text-sm tracking-tight">DR BALO MÉDECINE</p>
                <p className="text-xs text-blue-200">{t.slogan}</p>
              </div>
            </button>

            <div className="flex items-center gap-3 text-blue-100 text-sm font-medium italic">
              <Activity className="w-5 h-5 text-[#38BDF8] shrink-0" />
              <span>{t.home.footerTagline}</span>
              <Activity className="w-5 h-5 text-[#38BDF8] shrink-0 hidden sm:block" />
            </div>

            <button
              type="button"
              onClick={() => handleNav('cases')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span>{t.home.footerCta}</span>
            </button>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-blue-200">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-1.5">
              <button type="button" onClick={() => handleNav('specialties')} className="hover:text-white cursor-pointer">
                {t.nav.specialties}
              </button>
              <button type="button" onClick={() => handleNav('videos')} className="hover:text-white cursor-pointer">
                {t.nav.videos}
              </button>
              <button type="button" onClick={() => handleNav('downloads')} className="hover:text-white cursor-pointer">
                {t.nav.resources}
              </button>
              <button type="button" onClick={() => handleNav('faq')} className="hover:text-white cursor-pointer">
                {t.nav.faq}
              </button>
              <button type="button" onClick={() => handleNav('about')} className="hover:text-white cursor-pointer">
                {t.nav.about}
              </button>
              <button type="button" onClick={() => handleNav('settings')} className="hover:text-white cursor-pointer">
                {t.nav.settings}
              </button>
            </div>
            <p className="text-center sm:text-right">
              DR BALO MÉDECINE — {lang === 'fr' ? 'Une initiative de Mathieu DOVONOU.' : 'An initiative by Mathieu DOVONOU.'}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
