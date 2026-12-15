import { NavLink } from 'react-router-dom';
import Icon from './Icon';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: 'space_dashboard', end: true },
  { to: '/questionnaires', label: 'Kuesioner', icon: 'quiz' },
  { to: '/input', label: 'Input Data', icon: 'table_edit' },
  { to: '/charts', label: 'Grafik', icon: 'insert_chart' },
  { to: '/entropy', label: 'Entropy', icon: 'functions' },
  { to: '/topsis', label: 'TOPSIS', icon: 'hub' },
  { to: '/results', label: 'Results', icon: 'leaderboard' },
  { to: '/guide', label: 'Guide', icon: 'menu_book' },
];

const ACTIVE =
  'flex items-center gap-gutter-sm px-3 py-2.5 rounded-DEFAULT bg-electric/15 border border-electric/40 text-light-on-surface dark:text-dark-on-surface font-label text-label-lg transition-colors';
const IDLE =
  'flex items-center gap-gutter-sm px-3 py-2.5 rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-label-lg transition-colors';

const ENGINE = {
  checking: { dot: 'bg-warning', label: 'Memeriksa Engine…', text: 'Menghubungi API FastAPI.' },
  online: { dot: 'bg-benefit', label: 'MCDM Engine Siap', text: 'Terhubung ke API FastAPI.' },
  offline: { dot: 'bg-cost', label: 'Engine Tidak Terjangkau', text: 'Backend FastAPI belum berjalan atau alamatnya salah.' },
};

function SidebarContent({ apiStatus, onNavigate }) {
  const engine = ENGINE[apiStatus] ?? ENGINE.checking;
  return (
    <>
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm px-2 py-1">
          <div className="w-10 h-10 rounded-DEFAULT bg-electric flex items-center justify-center shadow-lg shadow-electric/30 shrink-0">
            <Icon name="deployed_code" className="text-light-on-primary text-title-lg" />
          </div>
          <div className="min-w-0">
            <span className="block font-headline text-title-md font-bold text-light-on-surface dark:text-dark-on-surface leading-tight">Entropy-TOPSIS</span>
            <span className="block font-mono text-body-sm text-cyan-accent">Calculator v2.4</span>
          </div>
        </div>

        <nav aria-label="Navigasi Utama" className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate} className={({ isActive }) => (isActive ? ACTIVE : IDLE)}>
              {({ isActive }) => (
                <>
                  <Icon name={item.icon} className={`text-title-lg ${isActive ? 'text-cyan-accent' : ''}`} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
        <div className="flex items-center gap-2 mb-1">
          <span role="status" aria-label={engine.label} className={`inline-block w-2.5 h-2.5 rounded-full ${engine.dot}`} />
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">{engine.label}</span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{engine.text}</p>
      </div>
    </>
  );
}

const SHELL =
  'flex-col w-64 shrink-0 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-xl border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-md justify-between';

/** Sidebar desktop (lg+) dan drawer slide-over untuk tablet/mobile (sesuai design system). */
export default function Sidebar({ apiStatus, mobileOpen, onClose }) {
  return (
    <>
      <aside id="app-sidebar" className={`relative z-20 hidden lg:flex min-h-screen ${SHELL}`}>
        <SidebarContent apiStatus={apiStatus} />
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <button type="button" aria-label="Tutup menu navigasi" onClick={onClose} className="absolute inset-0 bg-dark-scrim/60 backdrop-blur-sm cursor-default" />
          <aside className={`relative flex h-full ${SHELL} et-surface-in`}>
            <SidebarContent apiStatus={apiStatus} onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}
