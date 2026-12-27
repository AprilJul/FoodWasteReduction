export function Notice({
    message,
    tone = 'success',
}: {
    message: string;
    tone?: 'success' | 'error';
}) {
    if (!message) return null;

    return (
        <div
            key={`${tone}-${message}`}
            role={tone === 'error' ? 'alert' : 'status'}
            aria-live={tone === 'error' ? 'assertive' : 'polite'}
            className={`rounded-xl border px-4 py-3 text-sm transition-colors duration-200 ease-in-out ${
                tone === 'error'
                    ? 'frs-stage-focus border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200'
                    : 'frs-pulse-confirm border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200'
            }`}
        >
            {message}
        </div>
    );
}
