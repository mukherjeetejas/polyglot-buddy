import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/store/auth';
import { AppLayout } from './AppLayout';
import { RouteError } from './RouteError';
import { PageSkeleton } from '@/components/ui/Skeleton';

const named = <K extends string>(loader: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => loader().then((m) => ({ default: m[name] })));

const LandingPage = named(() => import('@/features/landing/LandingPage'), 'LandingPage');
const LoginPage = named(() => import('@/features/auth/AuthPages'), 'LoginPage');
const RegisterPage = named(() => import('@/features/auth/AuthPages'), 'RegisterPage');
const DashboardPage = named(() => import('@/features/dashboard/DashboardPage'), 'DashboardPage');
const TrackPage = named(() => import('@/features/track/TrackPage'), 'TrackPage');
const LessonPlayer = named(() => import('@/features/lesson/LessonPlayer'), 'LessonPlayer');
const WordsPage = named(() => import('@/features/vocab/WordsPage'), 'WordsPage');
const WordDetailPage = named(() => import('@/features/vocab/WordDetailPage'), 'WordDetailPage');
const PracticePage = named(() => import('@/features/vocab/PracticePage'), 'PracticePage');
const ExercisesPage = named(() => import('@/features/exercises/ExercisesPage'), 'ExercisesPage');
const ExercisePage = named(() => import('@/features/exercises/ExercisePage'), 'ExercisePage');
const ProgressPage = named(() => import('@/features/progress/ProgressPage'), 'ProgressPage');
const SettingsPage = named(() => import('@/features/settings/SettingsPage'), 'SettingsPage');
const StartPage = named(() => import('@/features/start/StartPage'), 'StartPage');
const CertificatePage = named(() => import('@/features/certificate/CertificatePage'), 'CertificatePage');

function Standalone({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-content px-6 py-16">
          <PageSkeleton />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

function RequireAuth() {
  const token = useAuth((s) => s.token);
  const loc = useLocation();
  if (!token) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <Outlet />;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const token = useAuth((s) => s.token);
  if (token) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <RouteError />,
    element: (
      <Standalone>
        <LandingPage />
      </Standalone>
    ),
  },
  {
    path: '/login',
    errorElement: <RouteError />,
    element: (
      <GuestOnly>
        <Standalone>
          <LoginPage />
        </Standalone>
      </GuestOnly>
    ),
  },
  {
    path: '/register',
    errorElement: <RouteError />,
    element: (
      <GuestOnly>
        <Standalone>
          <RegisterPage />
        </Standalone>
      </GuestOnly>
    ),
  },
  {
    path: '/app',
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      // Focus mode: outside the main layout.
      {
        path: 'lesson/:day',
        errorElement: <RouteError />,
        element: (
          <Standalone>
            <LessonPlayer />
          </Standalone>
        ),
      },
      {
        path: 'certificate',
        errorElement: <RouteError />,
        element: (
          <Standalone>
            <CertificatePage />
          </Standalone>
        ),
      },
      {
        element: <AppLayout />,
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage />, errorElement: <RouteError /> },
          { path: 'track', element: <TrackPage />, errorElement: <RouteError /> },
          { path: 'words', element: <WordsPage />, errorElement: <RouteError /> },
          { path: 'words/:id', element: <WordDetailPage />, errorElement: <RouteError /> },
          { path: 'practice', element: <PracticePage />, errorElement: <RouteError /> },
          { path: 'exercises', element: <ExercisesPage />, errorElement: <RouteError /> },
          { path: 'exercises/:id', element: <ExercisePage />, errorElement: <RouteError /> },
          { path: 'progress', element: <ProgressPage />, errorElement: <RouteError /> },
          { path: 'settings', element: <SettingsPage />, errorElement: <RouteError /> },
          { path: 'start', element: <StartPage />, errorElement: <RouteError /> },
        ],
      },
    ],
  },
  {
    path: '*',
    errorElement: <RouteError />,
    loader: () => {
      throw new Response('Not found', { status: 404 });
    },
  },
]);
