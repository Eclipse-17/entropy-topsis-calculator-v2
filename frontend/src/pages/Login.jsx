import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';

export default function Login() {
  const { isAuthenticated, loading, login, register } = useAuth();
  const { isDark, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Masuk | Entropy-TOPSIS Calculator';
  }, []);

  if (loading) return <main className="grid min-h-screen place-items-center text-light-on-surface dark:text-dark-on-surface">Memeriksa sesi...</main>;
  if (isAuthenticated) return <Navigate to={location.state?.from?.pathname || '/'} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (mode === 'register' && password !== confirmPassword) {
      setError('Konfirmasi kata sandi belum sama.');
      return;
    }

    setSubmitting(true);
    try {
      const credentials = { email, password };
      if (mode === 'register') {
        await register({ ...credentials, name });
      } else {
        await login(credentials);
      }
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-light-background dark:bg-dark-background">
      <img src="/images/kos-building-night.jpg" alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-[0.14] dark:opacity-[0.24] dark:brightness-[0.55]" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-light-background/95 via-light-background/75 to-cyan-accent/10 dark:from-dark-background/95 dark:via-dark-background/80 dark:to-electric/10" />

      <button
        type="button"
        onClick={toggle}
        aria-label="Ubah tema gelap atau terang"
        className="fixed right-gutter-lg top-gutter-lg z-20 inline-flex h-11 w-11 items-center justify-center rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest/80 text-light-on-surface backdrop-blur-xl dark:border-dark-outline-variant dark:bg-dark-surface-container-lowest/80 dark:text-dark-on-surface"
      >
        <Icon name={isDark ? 'light_mode' : 'dark_mode'} className="text-title-lg" />
      </button>

      <div className="relative z-10 grid min-h-screen place-items-center px-gutter-md py-gutter-xl">
        <section className="et-surface-in w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest/90 p-gutter-xl shadow-2xl shadow-light-shadow/10 backdrop-blur-xl dark:border-dark-outline-variant dark:bg-dark-surface-container-lowest/90 dark:shadow-black/30">
          <div className="mb-gutter-xl flex items-center gap-gutter-md">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-electric shadow-lg shadow-electric/30">
              <Icon name="deployed_code" className="text-title-lg text-white" />
            </div>
            <div>
              <h1 className="font-headline text-title-lg font-bold text-light-on-surface dark:text-dark-on-surface">Entropy-TOPSIS</h1>
              <p className="font-mono text-body-sm text-cyan-accent">Calculator v2.4</p>
            </div>
          </div>

          <div className="mb-gutter-lg">
            <p className="mb-1 font-label text-label-md uppercase tracking-wider text-cyan-accent">Akses Aplikasi</p>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {mode === 'login' ? 'Masuk ke akun Anda' : 'Buat akun baru'}
            </h2>
            <p className="mt-2 text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {mode === 'login' ? 'Masuk untuk membuka kalkulator.' : 'Daftar untuk menyimpan akun dan mulai menggunakan kalkulator.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-gutter-md" noValidate>
            {mode === 'register' && (
              <div>
                <label htmlFor="login-name" className="mb-2 block font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Nama</label>
                <input
                  id="login-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={80}
                  required
                  placeholder="Nama Anda"
                  className="h-12 w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-container-low px-3 text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-cyan-accent focus:ring-cyan-accent/30 dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface dark:placeholder:text-dark-on-surface-variant"
                />
              </div>
            )}
            <div>
              <label htmlFor="login-email" className="mb-2 block font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Email</label>
              <div className="relative">
                <Icon name="mail" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-title-lg text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  maxLength={254}
                  required
                  placeholder="nama@perusahaan.com"
                  className="h-12 w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-container-low pl-11 pr-3 text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-cyan-accent focus:ring-cyan-accent/30 dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface dark:placeholder:text-dark-on-surface-variant"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-2 block font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Kata sandi</label>
              <div className="relative">
                <Icon name="lock" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-title-lg text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  minLength={mode === 'register' ? 8 : undefined}
                  maxLength={128}
                  required
                  placeholder="Masukkan kata sandi"
                  className="h-12 w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-container-low pl-11 pr-11 text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-cyan-accent focus:ring-cyan-accent/30 dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface dark:placeholder:text-dark-on-surface-variant"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-DEFAULT text-light-on-surface-variant hover:bg-light-surface-container dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container"
                >
                  <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-title-lg" />
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label htmlFor="login-confirm-password" className="mb-2 block font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Konfirmasi kata sandi</label>
                <input
                  id="login-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  placeholder="Ulangi kata sandi"
                  className="h-12 w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-container-low px-3 text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-cyan-accent focus:ring-cyan-accent/30 dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface dark:placeholder:text-dark-on-surface-variant"
                />
              </div>
            )}

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-DEFAULT border border-light-error/30 bg-light-error-container/70 px-3 py-2.5 text-body-sm text-light-on-error-container dark:border-dark-error/30 dark:bg-dark-error-container/50 dark:text-dark-on-error-container">
                <Icon name="error" className="mt-0.5 shrink-0 text-title-md" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={submitting} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-DEFAULT bg-electric px-gutter-md font-label text-label-lg text-white shadow-lg shadow-electric/20 transition-colors hover:bg-electric/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-dark-background">
              {submitting ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Buat Akun'}
              {!submitting && <Icon name="arrow_forward" className="text-title-md" />}
            </button>
          </form>

          <p className="mt-gutter-lg text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode((current) => (current === 'login' ? 'register' : 'login'));
                setError('');
              }}
              className="font-label text-cyan-accent hover:underline"
            >
              {mode === 'login' ? 'Buat akun' : 'Masuk'}
            </button>
          </p>
        </section>
      </div>
    </main>
  );
}
