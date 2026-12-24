import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useLogin, useRegister } from '@/api/auth';
import { isApiError } from '@/api/client';
import { Wordmark } from '@/components/Logo';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/GermanInput';
import { detectTimezone } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import { HeroLine } from '@/features/landing/LandingPage';

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="self-start rounded-md" aria-label="Wortweg home">
          <Wordmark />
        </Link>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 lang="de" className="display text-[44px] text-ink sm:text-[52px]">
            {title}
          </h1>
          <p className="mt-3 text-[15px] text-ink-2">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-[14px] text-ink-2">{footer}</div>
        </div>
      </div>
      <aside className="relative hidden overflow-hidden border-l border-rule bg-paper-2 lg:flex lg:flex-col lg:justify-between lg:p-12" aria-hidden>
        <p className="smallcaps">Fahrplan · Tag 1 → Tag 100</p>
        <div className="-mx-12">
          <HeroLine />
        </div>
        <blockquote>
          <p lang="de" className="german-serif text-[26px] leading-snug text-ink">
            „Der Weg ist das Ziel.“
          </p>
          <p className="mt-2 text-[14px] text-ink-3-text">The journey is the destination.</p>
        </blockquote>
      </aside>
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="tint-die rounded-[12px] border border-rule px-4 py-3 text-[14px] font-medium text-ink">
      {message}
    </p>
  );
}

function useNext() {
  const [params] = useSearchParams();
  const next = params.get('next');
  return next && next.startsWith('/app') ? next : '/app';
}

export function LoginPage() {
  useDocumentTitle('Anmelden');
  const login = useLogin();
  const navigate = useNavigate();
  const next = useNext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const err = login.error;
  const fe = isApiError(err) ? err.fieldErrors : {};

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email: email.trim(), password }, { onSuccess: () => navigate(next, { replace: true }) });
  };

  return (
    <AuthShell
      title="Willkommen zurück."
      subtitle="Log in to continue your track."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-bold text-ink underline decoration-signal decoration-2 underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={err ? (isApiError(err) ? err.message : 'Login failed.') : null} />
        <TextField id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={fe.email} />
        <TextField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fe.password}
        />
        <Button type="submit" size="lg" className="w-full" loading={login.isPending} iconRight={<ArrowRight size={18} />}>
          Anmelden
        </Button>
        {import.meta.env.VITE_USE_MOCKS === 'true' && (
          <p className="muted text-center text-[12.5px]">Mock mode · demo@wortweg.app / wortweg123</p>
        )}
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  useDocumentTitle('Konto erstellen');
  const register = useRegister();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [local, setLocal] = useState<Record<string, string>>({});
  const err = register.error;
  const fe = { ...(isApiError(err) ? err.fieldErrors : {}), ...local };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!displayName.trim()) v.displayName = 'Tell us what to call you.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) v.email = 'Enter a valid email address.';
    if (password.length < 8) v.password = 'Use at least 8 characters.';
    setLocal(v);
    if (Object.keys(v).length) return;
    register.mutate(
      { email: email.trim(), password, displayName: displayName.trim(), timezone: detectTimezone() },
      { onSuccess: () => navigate('/app', { replace: true }) },
    );
  };

  return (
    <AuthShell
      title="Einsteigen, bitte."
      subtitle="Create your account. Day 1 is ready the moment you are."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-ink underline decoration-signal decoration-2 underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={err && !Object.keys(fe).length ? (isApiError(err) ? err.message : 'Registration failed.') : null} />
        <TextField
          id="displayName"
          label="Your name"
          autoComplete="nickname"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          error={fe.displayName}
        />
        <TextField id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fe.email} />
        <TextField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fe.password}
          hint="At least 8 characters."
        />
        <Button type="submit" size="lg" className="w-full" loading={register.isPending} iconRight={<ArrowRight size={18} />}>
          Konto erstellen
        </Button>
        <p className="muted text-center text-[12.5px]">Your timezone ({detectTimezone()}) decides when tomorrow’s lesson unlocks.</p>
      </form>
    </AuthShell>
  );
}
