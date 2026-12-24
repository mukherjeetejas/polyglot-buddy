import type { ReactNode } from 'react';
import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import clsx from 'clsx';
import { Button } from './Button';

/** Side sheet on desktop, bottom sheet on mobile. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[rgba(20,19,15,.38)] backdrop-blur-[2px]" />
        <D.Content
          className={clsx(
            'fixed z-50 flex flex-col bg-card text-ink shadow-lift outline-none',
            'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[22px] border-t border-rule',
            'md:inset-y-3 md:left-auto md:right-3 md:max-h-none md:w-[440px] md:rounded-[22px] md:border',
          )}
        >
          <div className="flex items-start justify-between gap-3 border-b border-rule px-6 pb-4 pt-5">
            <div className="min-w-0">
              <D.Title asChild>
                <div>{title}</div>
              </D.Title>
              {description ? (
                <D.Description className="mt-1 text-[13px] text-ink-3-text">{description}</D.Description>
              ) : (
                <D.Description className="sr-only">Details</D.Description>
              )}
            </div>
            <D.Close aria-label="Close" className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-paper-2 hover:text-ink">
              <X size={18} />
            </D.Close>
          </div>
          <div className="scroll-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="border-t border-rule px-6 py-4">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Stay',
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[60] bg-[rgba(20,19,15,.42)] backdrop-blur-[2px]" />
        <D.Content className="card fixed left-1/2 top-1/2 z-[60] w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 p-6 outline-none">
          <D.Title className="font-display text-[22px] font-semibold text-ink">{title}</D.Title>
          <D.Description asChild>
            <div className="mt-2 text-[14px] text-ink-2">{body}</div>
          </D.Description>
          <div className="mt-6 flex justify-end gap-2">
            <D.Close asChild>
              <Button variant="secondary">{cancelLabel}</Button>
            </D.Close>
            <Button
              variant="ink"
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
