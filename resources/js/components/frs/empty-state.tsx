import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    compact = false,
    className,
}: {
    icon?: LucideIcon;
    title: string;
    description: string;
    action?: ReactNode;
    compact?: boolean;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'frs-stage-focus flex flex-col items-center justify-center text-center',
                compact ? 'px-4 py-6' : 'px-6 py-10',
                className,
            )}
        >
            {Icon && (
                <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-[#ebf2e9] text-[#1f5a37] dark:bg-secondary dark:text-secondary-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                </span>
            )}
            <p className="text-sm font-semibold text-[#17241b] dark:text-foreground">
                {title}
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#5f6f64] dark:text-muted-foreground">
                {description}
            </p>
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}
