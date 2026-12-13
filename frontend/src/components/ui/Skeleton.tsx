import clsx from 'clsx';

/** Paper-toned shimmer placeholder. Never use bare spinners. */
export function Skeleton({ className, rounded }: { className?: string; rounded?: 'full' | 'lg' }) {
  return (
    <div
      aria-hidden
      className={clsx('skeleton', rounded === 'full' && '!rounded-full', rounded === 'lg' && '!rounded-[22px]', className)}
    />
  );
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={clsx('space-y-2.5', className)} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={clsx('h-3.5', i === lines - 1 ? 'w-3/5' : 'w-full')} />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-12 w-72" />
      <div className="grid gap-5 md:grid-cols-3">
        <Skeleton rounded="lg" className="h-56 md:col-span-2" />
        <Skeleton rounded="lg" className="h-56" />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Skeleton rounded="lg" className="h-40" />
        <Skeleton rounded="lg" className="h-40" />
      </div>
    </div>
  );
}
