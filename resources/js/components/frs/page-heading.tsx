import type { ReactNode } from 'react';

export function PageHeading({
    eyebrow,
    title,
    description,
    action,
}: {
    eyebrow: string;
    title: string;
    description: string;
    action?: ReactNode;
}) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
                <p className="text-sm font-semibold tracking-wide text-emerald-700">
                    {eyebrow}
                </p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                    {title}
                </h1>
                <p className="mt-2 max-w-2xl text-muted-foreground">
                    {description}
                </p>
            </div>
            {action}
        </header>
    );
}
