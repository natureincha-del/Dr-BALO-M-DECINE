import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Coins,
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
  School,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { AvatarWithBadge } from './AvatarWithBadge.tsx';
import { useApp } from '../context/AppContext.tsx';
import { UI_TEXT } from '../lib/i18n.ts';
import { AppRoute } from '../types.ts';

const STUDENT_SIDEBAR_ROUTES: AppRoute[] = [
  'dashboard',
  'evolution',
  'favorites',
  'downloads',
  'account',
  'settings',
  'admin',
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const {
    lang,
    setLang,
    route,
    navigate,
    user,
    profile,
    userRole,
    hasBlueBadge,
    economy,
    pushBackOverlay,
    popBackOverlay,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = UI_TEXT[lang];

  // Android back button closes mobile drawer before navigating back
  useEffect(() => {
    if (mobileOpen) {
      pushBackOverlay('mobile-drawer', () => setMobileOpen(false));
    } else {
      popBackOverlay('mobile-drawer');
    }
    return () => popBackOverlay('mobile-drawer');
  }, [mobileOpen, pushBackOverlay, popBackOverlay]);

  const primaryNav: { id: AppRoute; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t.nav.home, icon: <Home className="w-4 h-4" /> },
    { id: 'cases', label: t.nav.cases, icon: <Stethoscope className="w-4 h-4" /> },
    { id: 'training', label: t.nav.training, icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'university', label: t.nav.university, icon: <School className="w-4 h-4" /> },
    { id: 'esmeralda', label: t.nav.esmeralda, icon: <Sparkles className="w-4 h-4" /> },
    { id: 'videos', label: t.nav.videos, icon: <PlaySquare className="w-4 h-4" /> },
  ];

  const showSidebar = STUDENT_SIDEBAR_ROUTES.includes(route);

  const sidebarItems: { id: AppRoute; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'evolution', label: t.nav.evolution, icon: <TrendingUp className="w-4 h-4" /> },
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

  const displayName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Compte';

  return (
    <div className="app-canvas min-h-screen flex flex-col text-[#0A2351] pb-[64px] lg:pb-0">
      {/* Official Top Navigation Bar keeping the exact DR BALO logo + full name */}
      <header className="sticky top-0 z-40 bg-[#E6F0FC]/95 backdrop-blur-md border-b border-[#AFC7E5]/80 shadow-sm">
        <div className="max-w-[1440px] mx-auto flex items-stretch justify-between">
          {/* Left Brand Zone with official DR BALO logo + full name */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 px-3 sm:px-5 py-2 hover:bg-[#DCEAF9]/80 transition-colors shrink-0 cursor-pointer select-none"
            aria-label="DR BALO MÉDECINE"
          >
            <img
              src="/assets/aistudio/IMG-20261230-WA7106_0fe32c17.jpg"
              alt="Logo officiel DR BALO MÉDECINE"
              className="h-9 sm:h-11 w-auto object-contain mix-blend-multiply shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="text-left leading-tight">
              <p className="text-xs sm:text-sm font-extrabold tracking-tight text-[#0A2351] whitespace-nowrap">
                DR BALO <span className="text-[#F96A1B]">MÉDECINE</span>
              </p>
              <p className="hidden sm:block text-[10px] font-medium text-slate-600">
                {t.slogan}
              </p>
            </div>
          </button>

          {/* Right Deep Navy Navigation Bar (Desktop) */}
          <div className="hidden lg:flex flex-1 items-center justify-between gap-3 bg-gradient-to-r from-[#0A2351] via-[#0E316C] to-[#134791] text-white px-5 rounded-bl-[24px]">
            <nav className="flex items-center gap-1 xl:gap-1.5">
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
                    className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                className={`flex items-center gap-1.5 px-2 xl:px-2.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === 'downloads'
                    ? 'bg-[#1557B0] text-white'
                    : 'text-blue-100 hover:text-white hover:bg-white/10'
                }`}
                title={t.nav.resources}
              >
                <BookOpen className="w-4 h-4" />
                <span className="hidden xl:inline">{t.nav.resources}</span>
              </button>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Coin balance indicator when logged in */}
              {user && economy && (
                <button
                  type="button"
                  onClick={() => handleNav('evolution')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 rounded-lg tabular-nums cursor-pointer whitespace-nowrap shrink-0"
                  title="Mon solde de pièces"
                >
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  <span>{economy.coins.toLocaleString('fr-FR')}</span>
                </button>
              )}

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
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1 text-sm font-medium bg-white/10 hover:bg-white/20 border border-white/25 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <AvatarWithBadge
                    name={displayName}
                    photoURL={profile?.photoURL}
                    blueBadge={hasBlueBadge}
                    size="sm"
                  />
                  <span className="max-w-[120px] truncate">{displayName}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('account')}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold bg-[#F96A1B] hover:bg-[#E0580E] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t.nav.login}</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Controls */}
          <div className="flex lg:hidden items-center gap-2 px-3">
            {user && economy && (
              <button
                type="button"
                onClick={() => handleNav('evolution')}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold tabular-nums"
              >
                <Coins className="w-3.5 h-3.5 text-amber-600" />
                <span>{economy.coins >= 10000 ? `${Math.round(economy.coins / 1000)}k` : economy.coins}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
              className="px-2 py-2 text-xs font-bold text-[#0A2351] border border-slate-300 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-lg bg-[#0A2351] text-white hover:bg-[#0F306B] shrink-0"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-[#0A2351] text-white border-t border-white/10 px-4 py-4 space-y-1 max-h-[82vh] overflow-y-auto">
            {user && (
              <button
                type="button"
                onClick={() => handleNav('account')}
                className="w-full flex items-center gap-3 px-3 py-3 mb-2 rounded-xl bg-white/10 border border-white/15 text-left"
              >
                <AvatarWithBadge
                  name={displayName}
                  photoURL={profile?.photoURL}
                  blueBadge={hasBlueBadge}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{displayName}</p>
                  <p className="text-xs text-blue-200 tabular-nums">
                    {economy ? `${economy.coins.toLocaleString('fr-FR')} pièces` : user.email}
                  </p>
                </div>
              </button>
            )}
            {[
              ...primaryNav,
              { id: 'evolution' as AppRoute, label: t.nav.evolution, icon: <TrendingUp className="w-4 h-4" /> },
              { id: 'dashboard' as AppRoute, label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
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
                <span>{user ? t.nav.account : t.nav.login}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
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

      {/* Official Navy Footer Bar */}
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
              <button type="button" onClick={() => handleNav('evolution')} className="hover:text-white cursor-pointer">
                {t.nav.evolution}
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

      {/* Ergonomic Mobile Bottom Tab Bar (5 tabs, >=44px touch targets) */}
      <nav
        aria-label={lang === 'fr' ? 'Navigation principale mobile' : 'Primary mobile navigation'}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-2px_12px_rgba(10,35,81,0.06)]"
      >
        <div className="grid grid-cols-5 h-full max-w-lg mx-auto">
          {[
            {
              id: 'home' as AppRoute,
              label: lang === 'fr' ? 'Accueil' : 'Home',
              icon: <Home className="w-5 h-5" />,
              active: route === 'home',
            },
            {
              id: 'cases' as AppRoute,
              label: lang === 'fr' ? 'Cas' : 'Cases',
              icon: <Stethoscope className="w-5 h-5" />,
              active: route === 'cases' || route === 'case-solve' || route === 'specialties' || route === 'specialty-detail',
            },
            {
              id: 'university' as AppRoute,
              label: lang === 'fr' ? 'Université' : 'University',
              icon: <School className="w-5 h-5" />,
              active: route === 'university',
            },
            {
              id: 'esmeralda' as AppRoute,
              label: 'Esmeralda',
              icon: <Sparkles className="w-5 h-5" />,
              active: route === 'esmeralda',
            },
            {
              id: 'account' as AppRoute,
              label: lang === 'fr' ? 'Profil' : 'Profile',
              icon: <User className="w-5 h-5" />,
              active: route === 'account' || route === 'dashboard' || route === 'evolution' || route === 'settings' || route === 'admin',
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                item.active
                  ? item.id === 'esmeralda'
                    ? 'text-emerald-700'
                    : 'text-[#1557B0]'
                  : 'text-slate-500 hover:text-[#0A2351]'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
