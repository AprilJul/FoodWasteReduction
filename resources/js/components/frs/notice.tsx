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
            role={tone === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-4 py-3 text-sm ${tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}
        >
            {message}
        </div>
    );
}
