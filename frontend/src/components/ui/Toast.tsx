import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import * as RT from '@radix-ui/react-toast';
import { X } from 'lucide-react';
import clsx from 'clsx';

type Tone = 'info' | 'success' | 'error';
interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: Tone;
}

const Ctx = createContext<(t: Omit<ToastItem, 'id' | 'tone'> & { tone?: Tone }) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, 'id' | 'tone'> & { tone?: Tone }) => {
    setItems((xs) => [...xs.slice(-2), { id: Date.now() + Math.random(), tone: 'info', ...t }]);
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <Ctx.Provider value={value}>
      <RT.Provider swipeDirection="right" duration={4000}>
        {children}
        {items.map((t) => (
          <RT.Root
            key={t.id}
            onOpenChange={(open) => !open && setItems((xs) => xs.filter((x) => x.id !== t.id))}
            className={clsx(
              'card flex items-start gap-3 p-4 pr-2 data-[state=closed]:animate-none',
              t.tone === 'error' && 'tint-die',
              t.tone === 'success' && 'tint-tanne',
            )}
          >
            <span
              aria-hidden
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
              style={{ background: t.tone === 'error' ? 'var(--die)' : t.tone === 'success' ? 'var(--tanne)' : 'var(--senf)' }}
            />
            <div className="min-w-0 flex-1">
              <RT.Title className="text-[14px] font-bold text-ink">{t.title}</RT.Title>
              {t.description && <RT.Description className="mt-0.5 text-[13px] text-ink-2">{t.description}</RT.Description>}
            </div>
            <RT.Close aria-label="Dismiss" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-3 hover:text-ink">
              <X size={16} />
            </RT.Close>
          </RT.Root>
        ))}
        <RT.Viewport className="fixed bottom-20 right-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2 outline-none md:bottom-6" />
      </RT.Provider>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
