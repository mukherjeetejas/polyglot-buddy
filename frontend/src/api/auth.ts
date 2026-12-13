import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './keys';
import { useAuth } from '@/store/auth';
import type { AuthResponse, LoginRequest, RegisterRequest, Settings, User } from '@/types/api';

export function useLogin() {
  const setAuth = useAuth((s) => s.setAuth);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) =>
      api<AuthResponse>('/auth/login', { method: 'POST', body, noAuthRedirect: true }),
    onSuccess: (res) => {
      clearUserQueries(qc);
      setAuth(res.token, res.user);
      qc.setQueryData(keys.me, res.user);
    },
  });
}

export function useRegister() {
  const setAuth = useAuth((s) => s.setAuth);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterRequest) =>
      api<AuthResponse>('/auth/register', { method: 'POST', body, noAuthRedirect: true }),
    onSuccess: (res) => {
      clearUserQueries(qc);
      setAuth(res.token, res.user);
      qc.setQueryData(keys.me, res.user);
    },
  });
}

/** Removes every non-content query so one user never sees another's cached data. */
export function clearUserQueries(qc: ReturnType<typeof useQueryClient>) {
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'content' && q.queryKey[0] !== 'contentVersion' });
}

export function useLogout() {
  const logout = useAuth((s) => s.logout);
  const qc = useQueryClient();
  return () => {
    logout();
    clearUserQueries(qc);
  };
}

export function useMe() {
  const token = useAuth((s) => s.token);
  const setUser = useAuth((s) => s.setUser);
  return useQuery({
    queryKey: keys.me,
    queryFn: async ({ signal }) => {
      const me = await api<User>('/me', { signal });
      setUser(me);
      return me;
    },
    enabled: !!token,
    initialData: () => useAuth.getState().user ?? undefined,
    initialDataUpdatedAt: 0,
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  const setUser = useAuth((s) => s.setUser);
  return useMutation({
    mutationFn: (patch: Partial<Settings>) => api<User>('/me/settings', { method: 'PATCH', body: patch }),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: keys.me });
      const prev = qc.getQueryData<User>(keys.me);
      if (prev) {
        const next = { ...prev, settings: { ...prev.settings, ...patch } };
        qc.setQueryData(keys.me, next);
        setUser(next);
      }
      return { prev };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(keys.me, ctx.prev);
        setUser(ctx.prev);
      }
    },
    onSuccess: (user) => {
      qc.setQueryData(keys.me, user);
      setUser(user);
    },
  });
}
