import type { ReactNode } from 'react';

export function PageHeading({
    eyebrow,
    title,
    description,
    action,
}: {
    eyebrow?: string;
    title: string;
    description: string;
    action?: ReactNode;
}) {
    return (
        <header className="flex flex-wrap items-start justify-between gap-4 sm:items-center">
            <div>
                {eyebrow && (
                    <p className="mb-1 text-[11px] font-bold tracking-[0.14em] text-[#2c7248] uppercase">
                        {eyebrow}
                    </p>
                )}
                <h1 className="text-2xl font-bold tracking-tight text-[#16241b] sm:text-[1.7rem] dark:text-foreground">
                    {title}
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-[#5d6e63] dark:text-muted-foreground">
                    {description}
                </p>
            </div>
            {action && (
                <div className="flex flex-wrap items-center gap-2.5">
                    {action}
                </div>
            )}
        </header>
    );
}
