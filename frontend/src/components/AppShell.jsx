import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar, { NAV_ITEMS } from './Sidebar';
import { useCalculation } from '../context/CalculationContext';
import { useApiHealth } from '../hooks/useApiHealth';
import { useTheme } from '../hooks/useTheme';

const PAGE_BACKGROUNDS = {
  '/': '/images/kos-building-day.jpg',
  '/input': '/images/kos-exterior-candidate-1.jpg',
  '/charts': '/images/kos-results.jpg',
  '/entropy': '/images/kos-room-day.jpg',
  '/topsis': '/images/kos-results.jpg',
  '/results': '/images/kos-exterior-candidate-2.jpg',
  '/guide': '/images/kos-building-night.jpg',
};

/** Kerangka halaman: latar ambient + sidebar + top bar (sama pada semua halaman Stitch). */
export default function AppShell() {
  const { pathname } = useLocation();
  const { form } = useCalculation();
  const { isDark, toggle } = useTheme();
  const apiStatus = useApiHealth();
  const [menuOpen, setMenuOpen] = useState(false);
  const isDashboard = pathname === '/';
  const background = PAGE_BACKGROUNDS[pathname] ?? PAGE_BACKGROUNDS['/'];
  const title = NAV_ITEMS.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)))?.label ?? 'Entropy-TOPSIS';

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="relative min-h-screen flex overflow-x-hidden">
      {/* Ambient Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <img
          src={background}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.32] contrast-[1.06] saturate-[0.78] dark:opacity-[0.40] dark:brightness-[0.64] dark:saturate-[0.82]"
        />
        <div className="absolute inset-0 hidden bg-[radial-gradient(ellipse_at_24%_42%,rgba(255,196,87,0.44),transparent_9%),radial-gradient(ellipse_at_64%_36%,rgba(255,203,104,0.40),transparent_10%),radial-gradient(ellipse_at_82%_62%,rgba(255,174,66,0.34),transparent_12%)] dark:block" />
        <div className="absolute inset-0 bg-gradient-to-br from-light-background/44 via-light-background/32 to-light-background/50 dark:from-dark-background/54 dark:via-dark-background/42 dark:to-dark-background/58" />
        <div className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-electric/15 blur-3xl" />
        <div className={`absolute ${isDashboard ? 'top-1/3' : 'bottom-0'} right-0 w-96 h-96 rounded-full bg-cyan-accent/10 blur-3xl`} />
        {isDashboard && <div className="absolute bottom-0 left-1/3 w-80 h-80 rounded-full bg-violet-accent/15 blur-3xl" />}
      </div>

      <Sidebar apiStatus={apiStatus} mobileOpen={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <Navbar pageTitle={title} datasetName={form.datasetName} isDark={isDark} onToggleTheme={toggle} onOpenMenu={() => setMenuOpen(true)} />
        <Outlet />
      </div>
    </div>
  );
}
