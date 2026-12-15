import { useState } from 'react';
import Icon from './Icon';
import { useAuth } from '../context/AuthContext';

/** Top bar: breadcrumb, badge dataset aktif, dan pengubah tema. */
export default function Navbar({ pageTitle, datasetName, isDark, onToggleTheme, onOpenMenu }) {
  const { session, logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      window.location.assign('/login');
    } catch (error) {
      setLogoutError(error.message);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-lowest/80 backdrop-blur-xl border-b border-light-outline-variant dark:border-dark-outline-variant">
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface"
        >
          <Icon name="menu" className="text-title-lg" />
        </button>
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-body-sm min-w-0">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hidden sm:inline whitespace-nowrap">Entropy-TOPSIS Calculator</span>
          <Icon name="chevron_right" className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hidden sm:inline-block" />
          <span className="font-label text-label-md text-cyan-accent whitespace-nowrap">{pageTitle}</span>
        </nav>
      </div>

      <div className="flex items-center gap-gutter-sm min-w-0">
        {logoutError && <span role="alert" className="text-body-sm text-cost">{logoutError}</span>}
        <span role="status" className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-accent/15 border border-cyan-accent/40 text-cyan-accent min-w-0 max-w-xs">
          <Icon name="dataset" className="text-body-sm" />
          <span className="font-label text-label-md truncate" title={datasetName || undefined}>
            Dataset: {datasetName?.trim() || 'Belum diberi nama'}
          </span>
        </span>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Ubah tema gelap atau terang"
          className="inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface transition-colors duration-state-change hover:border-cyan-accent hover:text-cyan-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-accent"
        >
          <Icon name={isDark ? 'light_mode' : 'dark_mode'} className="text-title-lg" />
        </button>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Keluar dari aplikasi"
          title={session?.email || 'Keluar'}
          className="inline-flex items-center justify-center h-10 px-3 gap-2 rounded-DEFAULT bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface transition-colors duration-state-change hover:border-cost hover:text-cost focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cost"
        >
          <Icon name="logout" className="text-title-lg" />
          <span className="hidden md:inline font-label text-label-md">Keluar</span>
        </button>
      </div>
    </header>
  );
}
