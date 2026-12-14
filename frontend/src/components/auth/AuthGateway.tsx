import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Briefcase, Crown, Eye, EyeOff, Globe, UserRound, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { AuthConfig, UserRole } from '../../types/crm';
import { AlphaLogo } from '../brand/AlphaLogo';
import { Girih } from '../brand/Girih';
import { ThemeToggle } from '../ui/ThemeToggle';

type Mode = 'login' | 'register';

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition-colors focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-lapis-700 dark:bg-lapis-950 dark:text-white';

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
  </label>
);

export const AuthGateway: React.FC<{ initialMode: Mode }> = ({ initialMode }) => {
  const { bi, lang, toggleLang } = useLanguage();
  const { loginWithCredentials, verifyRegisterOtp, loginDemo, notify, user } = useCrm();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>(initialMode);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);

  // login
  const [firstName, setFirstName] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [password, setPassword] = useState('');

  // register
  const [regStep, setRegStep] = useState<'details' | 'verify' | 'issued'>('details');
  const [regFirst, setRegFirst] = useState('');
  const [regLast, setRegLast] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [code, setCode] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regPass2, setRegPass2] = useState('');
  const [sandboxCode, setSandboxCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [issuedId, setIssuedId] = useState('');
  const codeRef = useRef<HTMLInputElement>(null);
  // Keeps the "account opened" screen visible after registration signs the user in.
  const holdRedirect = useRef(false);

  useEffect(() => setMode(initialMode), [initialMode]);
  useEffect(() => {
    api.getAuthConfig().then(setConfig).catch(() => setConfig({ demoLogin: false, smtpConfigured: false, minPasswordLength: 8 }));
  }, []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  useEffect(() => {
    if (user && !holdRedirect.current) navigate(user.accountKind === 'client' ? '/client' : '/app', { replace: true });
  }, [user, navigate]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    navigate(next === 'login' ? '/login' : '/register', { replace: true });
  };

  const goHome = (kind: 'client' | 'employee') => navigate(kind === 'client' ? '/client' : '/app');

  const onLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await loginWithCredentials(firstName.trim(), companyId.trim(), password);
      notify(bi('Xush kelibsiz', 'Welcome back'), u.fullName);
      goHome(u.accountKind);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onDemo = async (role: UserRole) => {
    setError('');
    setBusy(true);
    try {
      const u = await loginDemo(role);
      goHome(u.accountKind);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.requestRegisterOtp({ firstName: regFirst.trim(), lastName: regLast.trim(), email: regEmail.trim() });
      setSandboxCode(res.sandboxCode ?? '');
      setRegStep('verify');
      setCooldown(30);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const minLen = config?.minPasswordLength ?? 8;
  const passOk = regPass.length >= minLen && /[A-Za-z]/.test(regPass) && /\d/.test(regPass);

  const onVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!passOk) {
      setError(bi(`Parol kamida ${minLen} ta belgi, harf va raqamdan iborat boʻlsin`, `Password needs ${minLen}+ characters with letters and digits`));
      return;
    }
    if (regPass !== regPass2) {
      setError(bi('Parollar mos kelmadi', 'Passwords do not match'));
      return;
    }
    setBusy(true);
    holdRedirect.current = true;
    try {
      const res = await verifyRegisterOtp({ email: regEmail.trim(), code: code.trim(), password: regPass, firstName: regFirst, lastName: regLast });
      setIssuedId(res.issuedCompanyId);
      setRegStep('issued');
    } catch (err) {
      holdRedirect.current = false;
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const demoRoles: Array<{ role: UserRole; label: string; note: string; icon: React.FC<{ className?: string }> }> = [
    { role: 'director', label: bi('Direktor', 'Director'), note: bi('Hammasi, jumladan oyliklar', 'Everything, incl. payroll'), icon: Crown },
    { role: 'hr', label: 'HR', note: bi('Xodimlar va oylik', 'Staff and payroll'), icon: Users },
    { role: 'manager', label: bi('Menejer', 'Manager'), note: bi('Mijozlar va hisoblar', 'Clients and accounts'), icon: Briefcase },
    { role: 'client', label: bi('Mijoz', 'Client'), note: bi('Shaxsiy kabinet', 'Personal banking'), icon: UserRound },
  ];

  return (
    <div className="flex min-h-screen bg-chinni dark:bg-[#06101d]">
      {/* Lapis panel: the brand's one decorative moment */}
      <aside className="relative hidden w-[42%] max-w-xl overflow-hidden bg-lapis-800 text-white lg:flex lg:flex-col lg:justify-between">
        <Girih className="text-amber-300/[0.13]" size={64} />
        <div className="absolute inset-0 bg-gradient-to-t from-lapis-950/90 via-lapis-900/30 to-transparent" />
        <div className="relative p-10">
          <Link to="/">
            <AlphaLogo variant="light" />
          </Link>
        </div>
        <div className="ink-in relative space-y-5 p-10">
          <p className="font-display text-[2.6rem] font-semibold leading-[1.08]">
            {bi('Mijozlar, hisoblar va oyliklar bitta daftarda.', 'Clients, accounts and payroll in one ledger.')}
          </p>
          <p className="max-w-sm text-sm leading-relaxed text-lapis-100">
            {bi(
              'Har bir soʻm yozuvga ega: kirim, oʻtkazma va ish haqi audit jurnalida qoladi.',
              'Every som leaves a record: deposits, transfers and salaries stay in the audit trail.',
            )}
          </p>
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-5 py-4 sm:px-10">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white">
            <ArrowLeft className="h-4 w-4" /> {bi('Bosh sahifa', 'Home')}
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-lapis-800 dark:bg-lapis-900"
            >
              <Globe className="h-3.5 w-3.5" /> {lang === 'uz' ? "O'zbek" : 'English'}
            </button>
            <ThemeToggle compact />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-10">
          <div className="w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <AlphaLogo />
            </div>

            {regStep !== 'issued' && (
              <div className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200 dark:bg-lapis-900 dark:ring-lapis-800" role="tablist">
                {(['login', 'register'] as Mode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchMode(m)}
                    className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                      mode === m ? 'bg-lapis-800 text-white dark:bg-amber-500 dark:text-lapis-950' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {m === 'login' ? bi('Kirish', 'Sign in') : bi('Hisob ochish', 'Open an account')}
                  </button>
                ))}
              </div>
            )}

            {mode === 'login' ? (
              <>
                <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">{bi('Tizimga kirish', 'Sign in')}</h1>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  {bi('Xodimlar va mijozlar uchun yagona kirish. ID bank tomonidan beriladi.', 'One sign-in for staff and clients. Your ID is issued by the bank.')}
                </p>

                <form onSubmit={onLogin} className="mt-6 space-y-4">
                  <Field label={bi('Ism', 'First name')}>
                    <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" required className={inputCls} />
                  </Field>
                  <Field label={bi('Bank ID', 'Bank ID')} hint={bi('Masalan: ALPH-2001', 'For example: ALPH-2001')}>
                    <input
                      value={companyId}
                      onChange={(e) => setCompanyId(e.target.value.toUpperCase())}
                      autoComplete="username"
                      required
                      spellCheck={false}
                      className={`${inputCls} font-mono`}
                    />
                  </Field>
                  <Field label={bi('Parol', 'Password')}>
                    <div className="relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                        className={`${inputCls} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={showPass ? bi('Parolni yashirish', 'Hide password') : bi('Parolni koʻrsatish', 'Show password')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </Field>
                  {error && <p className="rounded-lg bg-anor-50 px-3 py-2 text-sm text-anor-700 dark:bg-anor-700/20 dark:text-anor-300">{error}</p>}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl bg-lapis-800 py-3 text-sm font-semibold text-white hover:bg-lapis-700 disabled:opacity-60 dark:bg-amber-500 dark:text-lapis-950 dark:hover:bg-amber-400"
                  >
                    {busy ? bi('Tekshirilmoqda…', 'Checking…') : bi('Kirish', 'Sign in')}
                  </button>
                </form>

                {config?.demoLogin && (
                  <div className="mt-9">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{bi('Demo rejimda koʻrish', 'Explore in demo mode')}</p>
                    <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                      {bi('Har bir rol oʻz huquqlari bilan ochiladi.', 'Each role opens with its own permissions.')}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {demoRoles.map(({ role, label, note, icon: Icon }) => (
                        <button
                          key={role}
                          type="button"
                          disabled={busy}
                          onClick={() => void onDemo(role)}
                          className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-amber-400 disabled:opacity-60 dark:border-lapis-800 dark:bg-lapis-900 dark:hover:border-amber-500"
                        >
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>
                            <span className="block text-sm font-semibold text-slate-900 dark:text-white">{label}</span>
                            <span className="block text-xs text-slate-500 dark:text-slate-400">{note}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : regStep === 'issued' ? (
              <div className="ink-in space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">{bi('Hisobingiz ochildi', 'Your account is open')}</h1>
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                    {bi('Keyingi safar shu ID, ismingiz va parolingiz bilan kirasiz. ID nusxasi emailingizga ham yuborildi.', 'Next time, sign in with this ID, your first name and password. A copy was emailed to you.')}
                  </p>
                </div>
                <div className="relative overflow-hidden rounded-2xl bg-lapis-800 p-6 text-white">
                  <Girih className="text-amber-300/[0.12]" />
                  <p className="relative text-xs text-lapis-100">{bi('Sizning Bank ID', 'Your Bank ID')}</p>
                  <p className="relative mt-1 font-display text-3xl font-semibold tracking-wide">{issuedId}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(issuedId);
                      notify(bi('ID nusxalandi', 'ID copied'));
                    }}
                    className="rounded-xl border border-slate-300 py-3 text-sm font-semibold text-slate-700 hover:bg-white dark:border-lapis-700 dark:text-slate-200 dark:hover:bg-lapis-900"
                  >
                    {bi('ID ni nusxalash', 'Copy ID')}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/client')}
                    className="rounded-xl bg-lapis-800 py-3 text-sm font-semibold text-white hover:bg-lapis-700 dark:bg-amber-500 dark:text-lapis-950"
                  >
                    {bi('Kabinetga oʻtish', 'Go to my banking')}
                  </button>
                </div>
              </div>
            ) : regStep === 'details' ? (
              <>
                <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">{bi('Hisob ochish', 'Open an account')}</h1>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  {bi('Emailingizga 6 xonali tasdiqlash kodi yuboramiz.', 'We will email you a 6-digit confirmation code.')}
                </p>
                <form onSubmit={requestCode} className="mt-6 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={bi('Ism', 'First name')}>
                      <input value={regFirst} onChange={(e) => setRegFirst(e.target.value)} required autoComplete="given-name" className={inputCls} />
                    </Field>
                    <Field label={bi('Familiya', 'Last name')}>
                      <input value={regLast} onChange={(e) => setRegLast(e.target.value)} required autoComplete="family-name" className={inputCls} />
                    </Field>
                  </div>
                  <Field label="Email">
                    <input type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required autoComplete="email" className={inputCls} />
                  </Field>
                  {error && <p className="rounded-lg bg-anor-50 px-3 py-2 text-sm text-anor-700 dark:bg-anor-700/20 dark:text-anor-300">{error}</p>}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl bg-lapis-800 py-3 text-sm font-semibold text-white hover:bg-lapis-700 disabled:opacity-60 dark:bg-amber-500 dark:text-lapis-950 dark:hover:bg-amber-400"
                  >
                    {busy ? bi('Yuborilmoqda…', 'Sending…') : bi('Kod yuborish', 'Send code')}
                  </button>
                </form>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRegStep('details');
                    setError('');
                  }}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" /> {bi('Emailni oʻzgartirish', 'Change email')}
                </button>
                <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">{bi('Emailni tasdiqlang', 'Confirm your email')}</h1>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  {bi(`Kod ${regEmail} manziliga yuborildi. U 5 daqiqa amal qiladi.`, `We sent a code to ${regEmail}. It is valid for 5 minutes.`)}
                </p>
                {sandboxCode && (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {bi('Demo rejim: email yuborilmadi, kod', 'Demo mode: no email sent, code')} <strong className="font-mono">{sandboxCode}</strong>
                  </p>
                )}
                <form onSubmit={onVerify} className="mt-6 space-y-4">
                  <Field label={bi('Tasdiqlash kodi', 'Confirmation code')}>
                    <input
                      ref={codeRef}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      className={`${inputCls} text-center font-display text-2xl tracking-[0.5em]`}
                    />
                  </Field>
                  <Field label={bi('Yangi parol', 'New password')} hint={bi(`Kamida ${minLen} ta belgi, harf va raqam`, `${minLen}+ characters, letters and digits`)}>
                    <input type="password" value={regPass} onChange={(e) => setRegPass(e.target.value)} autoComplete="new-password" required className={inputCls} />
                  </Field>
                  <Field label={bi('Parolni takrorlang', 'Repeat password')}>
                    <input type="password" value={regPass2} onChange={(e) => setRegPass2(e.target.value)} autoComplete="new-password" required className={inputCls} />
                  </Field>
                  {error && <p className="rounded-lg bg-anor-50 px-3 py-2 text-sm text-anor-700 dark:bg-anor-700/20 dark:text-anor-300">{error}</p>}
                  <button
                    type="submit"
                    disabled={busy || code.length !== 6}
                    className="w-full rounded-xl bg-lapis-800 py-3 text-sm font-semibold text-white hover:bg-lapis-700 disabled:opacity-60 dark:bg-amber-500 dark:text-lapis-950 dark:hover:bg-amber-400"
                  >
                    {busy ? bi('Tekshirilmoqda…', 'Checking…') : bi('Hisobni ochish', 'Open account')}
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || busy}
                    onClick={() => void requestCode()}
                    className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-900 disabled:opacity-60 dark:hover:text-white"
                  >
                    {cooldown > 0 ? bi(`Kodni qayta yuborish (${cooldown} s)`, `Resend code (${cooldown}s)`) : bi('Kodni qayta yuborish', 'Resend code')}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
