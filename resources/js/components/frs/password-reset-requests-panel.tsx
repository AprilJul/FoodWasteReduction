import { Check, KeyRound, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { frsApi } from '@/lib/frs-api';

type ResetRequestItem = {
    id: number;
    user_id: number;
    user_name: string | null;
    user_email: string | null;
    user_role: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'EXPIRED';
    reviewer_name: string | null;
    reviewed_at: string | null;
    approval_expires_at: string | null;
    rejection_reason: string | null;
    created_at: string | null;
    is_self: boolean;
};

const statusBadgeMap: Record<ResetRequestItem['status'], string> = {
    PENDING: 'bg-amber-100 text-amber-800',
    APPROVED: 'bg-emerald-100 text-emerald-800',
    REJECTED: 'bg-rose-100 text-rose-800',
    COMPLETED: 'bg-slate-100 text-slate-700',
    EXPIRED: 'bg-slate-100 text-slate-600',
};

export function PasswordResetRequestsPanel({
    onFeedback,
}: {
    onFeedback?: (message: string, tone?: 'success' | 'error') => void;
}) {
    const [items, setItems] = useState<ResetRequestItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<number | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await frsApi<{ data: ResetRequestItem[] }>(
                '/api/password-reset-requests',
            );
            setItems(res.data ?? []);
        } catch {
            // Silently ignore if user lacks permission
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function handleDecision(id: number, action: 'approve' | 'reject') {
        setBusyId(id);
        try {
            const res = await frsApi<{ message: string }>(
                `/api/password-reset-requests/${id}/${action}`,
                {
                    method: 'POST',
                    body: JSON.stringify(
                        action === 'reject'
                            ? { reason: 'Ditolak oleh Manager' }
                            : {},
                    ),
                },
            );
            onFeedback?.(res.message, 'success');
            await load();
        } catch (err) {
            onFeedback?.(
                err instanceof Error
                    ? err.message
                    : 'Gagal memproses permintaan reset password.',
                'error',
            );
        } finally {
            setBusyId(null);
        }
    }

    const pendingCount = items.filter((i) => i.status === 'PENDING').length;

    if (!loading && items.length === 0) {
        return null;
    }

    return (
        <section className="frs-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf1ec] px-5 py-4">
                <div className="flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                        <KeyRound className="size-4" />
                    </span>
                    <div>
                        <h2 className="text-base font-bold text-[#17241b]">
                            Permintaan Perubahan Password
                            {pendingCount > 0 && (
                                <span className="ml-2 inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                    {pendingCount} Menunggu
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-[#647569]">
                            Verifikasi dan setujui permintaan pemulihan akun
                            pengguna
                        </p>
                    </div>
                </div>
            </div>

            <div className="divide-y divide-[#edf1ec]">
                {loading ? (
                    <p className="p-5 text-sm text-[#647569]">
                        Memuat permintaan perubahan password...
                    </p>
                ) : (
                    items.map((item) => (
                        <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                        >
                            <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-[#17241b]">
                                        {item.user_name ?? 'Akun tidak dikenal'}
                                    </p>
                                    <span
                                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusBadgeMap[item.status]}`}
                                    >
                                        {item.status}
                                    </span>
                                </div>
                                <p className="text-xs text-[#647569]">
                                    {item.user_email} · {item.user_role}
                                    {item.reviewer_name
                                        ? ` · Diproses oleh ${item.reviewer_name}`
                                        : ''}
                                </p>
                            </div>

                            {item.status === 'PENDING' && !item.is_self && (
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={busyId === item.id}
                                        onClick={() =>
                                            void handleDecision(
                                                item.id,
                                                'approve',
                                            )
                                        }
                                        className="h-8 rounded-lg bg-[#1f5a37] px-3 text-xs text-white hover:bg-[#17462a]"
                                    >
                                        <Check className="size-3.5" />
                                        Approve
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={busyId === item.id}
                                        onClick={() =>
                                            void handleDecision(
                                                item.id,
                                                'reject',
                                            )
                                        }
                                        className="h-8 rounded-lg border-rose-200 px-3 text-xs text-rose-700 hover:bg-rose-50"
                                    >
                                        <X className="size-3.5" />
                                        Reject
                                    </Button>
                                </div>
                            )}

                            {item.status === 'PENDING' && item.is_self && (
                                <span className="text-xs text-[#647569]">
                                    Tidak dapat menyetujui permintaan sendiri
                                </span>
                            )}
                        </div>
                    ))
                )}
            </div>
        </section>
    );
}
