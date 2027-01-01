import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowRight,
    ArrowUp,
    Bell,
    Boxes,
    Calendar,
    CalendarClock,
    CheckCircle2,
    ClipboardList,
    FileBarChart2,
    Gauge,
    Leaf,
    Printer,
    Save,
    Send,
    ShoppingCart,
    Store,
    Trash2,
    TrendingUp,
    Users,
    Utensils,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { PasswordResetRequestsPanel } from '@/components/frs/password-reset-requests-panel';
import {
    PredictionChart,
    type ChartPoint,
    type ChartSummary,
} from '@/components/frs/prediction-chart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';
import {
    daysUntil,
    formatIdDate,
    formatIdNumber,
    formatRupiah,
    getIngredientVisual,
    getMenuImage,
} from '@/lib/frs-media';
import { dashboard } from '@/routes';

type ExpiringBatch = {
    batch_id: string;
    nama_bahan: string;
    jumlah_stok: string;
    satuan: string;
    tanggal_kedaluwarsa: string;
};

type UsableBatch = ExpiringBatch & {
    ingredient_id: string;
};

type Recommendation = {
    recommendation_id: string;
    ingredient_id: string;
    purchase_plan_id: number | null;
    nama_bahan: string;
    satuan: string;
    kebutuhan_siklus: string;
    stok_layak_pakai: string;
    jumlah_disarankan: string;
    tanggal_evaluasi: string;
    estimasi_biaya: number;
};

type TopWasteMenu = {
    menu_id: string;
    nama_menu: string;
    harga_jual: number;
    total_waste: number;
};

type NotificationItem = {
    id: number;
    pesan: string;
    sudah_dibaca: boolean;
    created_at: string;
};

type StaffUser = {
    id: number;
    name: string;
    email: string;
    role: string;
};

type Props = {
    summary: {
        menus: number;
        ingredients: number;
        availableIngredients: number;
        lowStock: number;
        expiringSoon: number;
        wasteThisMonth: number;
        wasteLastMonth: number;
        wasteToday: number;
        ordersToday: number;
        ordersPending: number;
        salesThisMonth: number;
        salesLastMonth: number;
        salesToday: number;
        wasteRate: number;
        efficiency: number;
        suppliers: number;
        plansPending: number;
    };
    expiringBatches: ExpiringBatch[];
    usableBatches: UsableBatch[];
    recommendations: Recommendation[];
    chartSeries: ChartPoint[];
    chartSummary?: ChartSummary;
    topWasteMenus: TopWasteMenu[];
    notifications: NotificationItem[];
};

const WASTE_REASONS = [
    'Kedaluwarsa',
    'Rusak / Busuk',
    'Sisa Produksi',
    'Over-portioning',
    'Gagal Masak / Tumpah',
    'Lainnya',
];

function percentDelta(current: number, previous: number): number | null {
    if (previous <= 0) return null;
    return ((current - previous) / previous) * 100;
}

export default function Dashboard({
    summary,
    expiringBatches,
    usableBatches,
    recommendations,
    chartSeries,
    chartSummary,
    topWasteMenus,
    notifications: initialNotifications,
}: Props) {
    const page = usePage();
    const { auth } = page.props;
    const role = auth.user.role ?? 'KASIR';

    const queryTab = useMemo(() => {
        const search = page.url.split('?')[1] ?? '';
        return new URLSearchParams(search).get('tab') ?? '';
    }, [page.url]);

    const [periodMode, setPeriodMode] = useState<'bulanan' | 'mingguan'>(
        'bulanan',
    );
    const [notifications, setNotifications] = useState(initialNotifications);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');

    // Kitchen quick waste form
    const [wasteBatchId, setWasteBatchId] = useState(
        usableBatches[0]?.batch_id ?? '',
    );
    const [wasteAmount, setWasteAmount] = useState('');
    const [wasteReason, setWasteReason] = useState('');
    const [customReason, setCustomReason] = useState('');
    const [busyWaste, setBusyWaste] = useState(false);

    // Purchasing quick plan selection
    const availableRecommendations = useMemo(
        () => recommendations.filter((item) => item.purchase_plan_id === null),
        [recommendations],
    );
    const [selectedRecs, setSelectedRecs] = useState<string[]>(() =>
        availableRecommendations[0]
            ? [availableRecommendations[0].recommendation_id]
            : [],
    );
    const [busyPlan, setBusyPlan] = useState(false);

    // Manager User Role panel (when ?tab=users)
    const [users, setUsers] = useState<StaffUser[]>([]);
    const [loadingUsers, setLoadingUsers] = useState(false);

    useEffect(() => {
        if (role === 'MANAGER' && queryTab === 'users') {
            setLoadingUsers(true);
            frsApi<StaffUser[]>('/api/users')
                .then((data) => setUsers(data))
                .catch((reason) => setError(errorMessage(reason)))
                .finally(() => setLoadingUsers(false));
        }
    }, [role, queryTab]);

    const monthLabel = useMemo(
        () =>
            new Intl.DateTimeFormat('id-ID', {
                month: 'short',
                year: 'numeric',
            }).format(new Date()),
        [],
    );

    const displayedChart = useMemo(
        () => (periodMode === 'mingguan' ? chartSeries.slice(-7) : chartSeries),
        [chartSeries, periodMode],
    );

    async function submitKitchenWaste(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const finalReason =
            wasteReason === 'Lainnya' ? customReason.trim() : wasteReason;
        if (!wasteBatchId || !finalReason) return;

        setBusyWaste(true);
        setError('');
        setNotice('');
        try {
            await frsApi('/api/waste-records', {
                method: 'POST',
                body: JSON.stringify({
                    waste_id: newFrsId('WST'),
                    batch_id: wasteBatchId,
                    tanggal: new Date().toISOString().slice(0, 10),
                    jumlah_terbuang: Number(wasteAmount),
                    alasan: finalReason,
                }),
            });
            setWasteAmount('');
            setWasteReason('');
            setCustomReason('');
            setNotice('Pencatatan food waste berhasil disimpan.');
            router.reload({
                only: ['summary', 'expiringBatches', 'usableBatches'],
            });
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusyWaste(false);
        }
    }

    async function submitQuickPlan() {
        if (selectedRecs.length === 0) return;
        setBusyPlan(true);
        setError('');
        setNotice('');
        const today = new Date().toISOString().slice(0, 10);
        const end = new Date(Date.now() + 6 * 86_400_000)
            .toISOString()
            .slice(0, 10);
        try {
            await frsApi('/api/purchase-plans', {
                method: 'POST',
                body: JSON.stringify({
                    tanggal_evaluasi: today,
                    periode_mulai: today,
                    periode_selesai: end,
                    recommendation_ids: selectedRecs,
                }),
            });
            setSelectedRecs([]);
            setNotice('Purchase plan berhasil diajukan ke Manager.');
            router.reload({ only: ['summary', 'recommendations'] });
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusyPlan(false);
        }
    }

    async function markNotificationRead(id: number) {
        try {
            await frsApi(`/api/notifications/${id}/read`, { method: 'PATCH' });
            setNotifications((prev) =>
                prev.map((item) =>
                    item.id === id ? { ...item, sudah_dibaca: true } : item,
                ),
            );
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    async function updateUserRole(userId: number, newRole: string) {
        setError('');
        setNotice('');
        try {
            const updated = await frsApi<StaffUser>(
                `/api/users/${userId}/role`,
                {
                    method: 'PATCH',
                    body: JSON.stringify({ role: newRole }),
                },
            );
            setUsers((prev) =>
                prev.map((u) => (u.id === userId ? updated : u)),
            );
            setNotice(`Role ${updated.name} diperbarui menjadi ${newRole}.`);
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    // ------------------------------------------------------------------
    // ROLE 1: KITCHEN STAFF DASHBOARD (Reference Panel 6)
    // ------------------------------------------------------------------
    if (role === 'KITCHEN_STAFF') {
        const selectedBatch = usableBatches.find(
            (b) => b.batch_id === wasteBatchId,
        );

        return (
            <>
                <Head title="Dashboard Kitchen" />
                <div className="frs-page space-y-6 p-5 md:p-7">
                    <PageHeading
                        title="Dashboard Kitchen"
                        description="Manajemen bahan, produksi, dan pencatatan food waste"
                        action={
                            <div className="flex items-center gap-2 rounded-xl border border-[#e3eae1] bg-white px-3.5 py-2 text-xs font-medium text-[#4e5f54] shadow-2xs">
                                <Calendar className="size-3.5 text-[#1f5a37]" />
                                {formatIdDate(new Date().toISOString())}
                            </div>
                        }
                    />

                    <Notice message={notice} />
                    <Notice message={error} tone="error" />

                    {/* 4 KPI Stat Cards matching Reference Panel 6 */}
                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <KitchenKpiCard
                            icon={Boxes}
                            iconTone="bg-[#e8f3e7] text-[#1f5a37]"
                            label="Total Bahan Tersedia"
                            value={`${summary.availableIngredients} item`}
                        />
                        <KitchenKpiCard
                            icon={AlertTriangle}
                            iconTone="bg-[#fef3e2] text-[#d97706]"
                            label="Bahan Menipis"
                            value={`${summary.lowStock} item`}
                        />
                        <KitchenKpiCard
                            icon={CalendarClock}
                            iconTone="bg-[#fdeceb] text-[#dc2626]"
                            label="Hampir Kedaluwarsa"
                            value={`${summary.expiringSoon} item`}
                        />
                        <KitchenKpiCard
                            icon={Trash2}
                            iconTone="bg-[#e8f3e7] text-[#1f5a37]"
                            label="Food Waste Hari Ini"
                            value={`${formatIdNumber(summary.wasteToday)} kg`}
                        />
                    </section>

                    {/* Notifications section when opened from sidebar */}
                    {queryTab === 'notifications' && (
                        <NotificationsCard
                            items={notifications}
                            onMarkRead={markNotificationRead}
                        />
                    )}

                    {/* Main 2-column Grid matching Reference Panel 6 */}
                    <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
                        {/* Left: Bahan Hampir Kedaluwarsa */}
                        <article className="frs-panel overflow-hidden">
                            <div className="flex items-center justify-between border-b border-[#edf1ec] px-5 py-4">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Bahan Hampir Kedaluwarsa
                                </h2>
                                <Link
                                    href="/inventory"
                                    className="text-xs font-semibold text-[#1f5a37] hover:underline"
                                >
                                    Lihat Semua
                                </Link>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-[#f7f9f6] text-xs font-semibold text-[#647569]">
                                        <tr>
                                            <th className="px-5 py-3">
                                                Bahan Baku
                                            </th>
                                            <th className="px-4 py-3">Sisa</th>
                                            <th className="px-5 py-3 text-right">
                                                Kedaluwarsa
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#edf1ec]">
                                        {expiringBatches.map((batch) => {
                                            const remainingDays = daysUntil(
                                                batch.tanggal_kedaluwarsa,
                                            );
                                            const visual = getIngredientVisual(
                                                batch.nama_bahan,
                                            );
                                            return (
                                                <tr
                                                    key={batch.batch_id}
                                                    className="transition hover:bg-[#fafcfa]"
                                                >
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <span
                                                                className={`flex size-8 items-center justify-center rounded-lg text-base ${visual.bg}`}
                                                            >
                                                                {visual.emoji}
                                                            </span>
                                                            <div>
                                                                <p className="font-semibold text-[#17241b]">
                                                                    {
                                                                        batch.nama_bahan
                                                                    }
                                                                </p>
                                                                <p className="text-[11px] text-[#78887d]">
                                                                    {
                                                                        batch.batch_id
                                                                    }
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5 font-medium text-[#2c3c31]">
                                                        {formatIdNumber(
                                                            batch.jumlah_stok,
                                                        )}{' '}
                                                        {batch.satuan}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                        <span className="font-medium text-[#243429]">
                                                            {formatIdDate(
                                                                batch.tanggal_kedaluwarsa,
                                                            )}
                                                        </span>{' '}
                                                        <span
                                                            className={`font-semibold ${
                                                                remainingDays <=
                                                                2
                                                                    ? 'text-[#dc2626]'
                                                                    : 'text-[#d97706]'
                                                            }`}
                                                        >
                                                            (
                                                            {Math.max(
                                                                remainingDays,
                                                                0,
                                                            )}{' '}
                                                            hari)
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {expiringBatches.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={3}
                                                    className="px-5 py-10 text-center text-sm text-[#6b7c71]"
                                                >
                                                    Semua stok bahan dalam masa
                                                    simpan aman.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </article>

                        {/* Right: Pencatatan Food Waste Quick Form */}
                        <form
                            onSubmit={submitKitchenWaste}
                            className="frs-panel flex flex-col justify-between p-5"
                        >
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Pencatatan Food Waste
                                </h2>
                                <p className="mt-1 text-xs text-[#647569]">
                                    Catat bahan terbuang; stok batch FEFO akan
                                    otomatis diperbarui.
                                </p>

                                <div className="mt-5 grid gap-3.5 sm:grid-cols-12">
                                    <label className="frs-field-label sm:col-span-5">
                                        Menu / Bahan
                                        <select
                                            id="dashboard-waste-batch"
                                            name="batch_id"
                                            required
                                            className="frs-select"
                                            value={wasteBatchId}
                                            onChange={(e) =>
                                                setWasteBatchId(e.target.value)
                                            }
                                        >
                                            <option value="">
                                                Pilih menu / bahan
                                            </option>
                                            {usableBatches.map((batch) => (
                                                <option
                                                    key={batch.batch_id}
                                                    value={batch.batch_id}
                                                >
                                                    {batch.nama_bahan} (
                                                    {formatIdNumber(
                                                        batch.jumlah_stok,
                                                    )}{' '}
                                                    {batch.satuan})
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    <label className="frs-field-label sm:col-span-3">
                                        Jumlah ({selectedBatch?.satuan ?? 'kg'})
                                        <Input
                                            id="dashboard-waste-amount"
                                            name="jumlah"
                                            required
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            placeholder="0,0"
                                            value={wasteAmount}
                                            onChange={(e) =>
                                                setWasteAmount(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-[#dce4da] bg-white"
                                        />
                                    </label>

                                    <label className="frs-field-label sm:col-span-4">
                                        Alasan
                                        <select
                                            id="dashboard-waste-reason"
                                            name="alasan"
                                            required
                                            className="frs-select"
                                            value={wasteReason}
                                            onChange={(e) =>
                                                setWasteReason(e.target.value)
                                            }
                                        >
                                            <option value="">
                                                Pilih alasan
                                            </option>
                                            {WASTE_REASONS.map((reason) => (
                                                <option
                                                    key={reason}
                                                    value={reason}
                                                >
                                                    {reason}
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    {wasteReason === 'Lainnya' && (
                                        <label className="frs-field-label sm:col-span-12">
                                            Detail Alasan
                                            <Input
                                                id="dashboard-waste-custom-reason"
                                                name="detail_alasan"
                                                required
                                                maxLength={255}
                                                placeholder="Tuliskan alasan pencatatan waste..."
                                                value={customReason}
                                                onChange={(e) =>
                                                    setCustomReason(
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-10 rounded-xl border-[#dce4da]"
                                            />
                                        </label>
                                    )}
                                </div>
                            </div>

                            <div className="mt-6 space-y-3">
                                <Button
                                    type="submit"
                                    disabled={
                                        busyWaste || usableBatches.length === 0
                                    }
                                    className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                                >
                                    <Save className="size-4" />
                                    {busyWaste
                                        ? 'Menyimpan...'
                                        : 'Simpan Pencatatan'}
                                </Button>

                                <div className="flex items-center justify-between text-xs text-[#647569]">
                                    <span>
                                        Pesanan menunggu dapur:{' '}
                                        <strong className="text-[#17241b]">
                                            {summary.ordersPending} pesanan
                                        </strong>
                                    </span>
                                    <Link
                                        href="/orders"
                                        className="font-semibold text-[#1f5a37] hover:underline"
                                    >
                                        Buka Jadwal Produksi →
                                    </Link>
                                </div>
                            </div>
                        </form>
                    </section>
                </div>
            </>
        );
    }

    // ------------------------------------------------------------------
    // ROLE 2: PURCHASING STAFF DASHBOARD (Reference Panel 5 summary)
    // ------------------------------------------------------------------
    if (role === 'PURCHASING_STAFF') {
        const selectedEstimate = availableRecommendations
            .filter((item) => selectedRecs.includes(item.recommendation_id))
            .reduce((sum, item) => sum + item.estimasi_biaya, 0);

        return (
            <>
                <Head title="Dashboard Purchasing" />
                <div className="frs-page space-y-6 p-5 md:p-7">
                    <PageHeading
                        title="Dashboard Purchasing"
                        description="Rencana pembelian bahan baku berdasarkan prediksi kebutuhan"
                        action={
                            <Button
                                asChild
                                className="h-10 rounded-xl bg-[#1f5a37] px-4 text-sm font-semibold text-white hover:bg-[#17462a]"
                            >
                                <Link href="/purchasing">
                                    + Kelola Purchase Plan
                                </Link>
                            </Button>
                        }
                    />

                    <Notice message={notice} />
                    <Notice message={error} tone="error" />

                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <KitchenKpiCard
                            icon={AlertTriangle}
                            iconTone="bg-[#fef3e2] text-[#d97706]"
                            label="Bahan Perlu Dibeli"
                            value={`${summary.lowStock} item`}
                        />
                        <KitchenKpiCard
                            icon={ClipboardList}
                            iconTone="bg-[#e8f3e7] text-[#1f5a37]"
                            label="Plan Menunggu Persetujuan"
                            value={`${summary.plansPending} plan`}
                        />
                        <KitchenKpiCard
                            icon={Boxes}
                            iconTone="bg-[#eef3ec] text-[#28593a]"
                            label="Total Bahan Baku"
                            value={`${summary.ingredients} item`}
                        />
                        <KitchenKpiCard
                            icon={ShoppingCart}
                            iconTone="bg-[#e8f3e7] text-[#1f5a37]"
                            label="Supplier Aktif"
                            value={`${summary.suppliers} supplier`}
                        />
                    </section>

                    {/* Quick Rekomendasi Pembelian Table matching Panel 5 */}
                    <section className="frs-panel overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ec] px-5 py-4">
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Rekomendasi Pembelian{' '}
                                    <span className="font-normal text-[#617267]">
                                        (Berdasarkan Prediksi Menu)
                                    </span>
                                </h2>
                            </div>
                            <Link
                                href="/purchasing"
                                className="text-xs font-semibold text-[#1f5a37] hover:underline"
                            >
                                Buka Halaman Purchase Plan →
                            </Link>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[680px] text-left text-sm">
                                <thead className="bg-[#f7f9f6] text-xs font-semibold text-[#5d6e63]">
                                    <tr>
                                        <th className="w-12 px-5 py-3">
                                            <input
                                                id="dashboard-select-all-recs"
                                                name="select_all_recommendations"
                                                type="checkbox"
                                                aria-label="Pilih semua rekomendasi"
                                                checked={
                                                    availableRecommendations.length >
                                                        0 &&
                                                    selectedRecs.length ===
                                                        availableRecommendations.length
                                                }
                                                onChange={(e) =>
                                                    setSelectedRecs(
                                                        e.target.checked
                                                            ? availableRecommendations.map(
                                                                  (r) =>
                                                                      r.recommendation_id,
                                                              )
                                                            : [],
                                                    )
                                                }
                                                className="size-4 rounded accent-[#1f5a37]"
                                            />
                                        </th>
                                        <th className="px-3 py-3">
                                            Bahan Baku
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Kebutuhan Prediksi
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Stok Saat Ini
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Kebutuhan Beli
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Estimasi Biaya
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#edf1ec]">
                                    {availableRecommendations.map((item) => {
                                        const checked = selectedRecs.includes(
                                            item.recommendation_id,
                                        );
                                        const visual = getIngredientVisual(
                                            item.nama_bahan,
                                        );
                                        return (
                                            <tr
                                                key={item.recommendation_id}
                                                className={
                                                    checked
                                                        ? 'bg-[#f4f9f3]'
                                                        : 'hover:bg-[#fafcfa]'
                                                }
                                            >
                                                <td className="px-5 py-3.5">
                                                    <input
                                                        id={`dashboard-rec-${item.recommendation_id}`}
                                                        name="recommendation_ids[]"
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() =>
                                                            setSelectedRecs(
                                                                (prev) =>
                                                                    prev.includes(
                                                                        item.recommendation_id,
                                                                    )
                                                                        ? prev.filter(
                                                                              (
                                                                                  id,
                                                                              ) =>
                                                                                  id !==
                                                                                  item.recommendation_id,
                                                                          )
                                                                        : [
                                                                              ...prev,
                                                                              item.recommendation_id,
                                                                          ],
                                                            )
                                                        }
                                                        className="size-4 rounded accent-[#1f5a37]"
                                                    />
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <span
                                                            className={`flex size-8 items-center justify-center rounded-lg text-base ${visual.bg}`}
                                                        >
                                                            {visual.emoji}
                                                        </span>
                                                        <span className="font-semibold text-[#17241b]">
                                                            {item.nama_bahan}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 text-right text-[#35463b]">
                                                    {formatIdNumber(
                                                        item.kebutuhan_siklus,
                                                    )}{' '}
                                                    {item.satuan}
                                                </td>
                                                <td className="px-4 py-3.5 text-right text-[#35463b]">
                                                    {formatIdNumber(
                                                        item.stok_layak_pakai,
                                                    )}{' '}
                                                    {item.satuan}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-semibold text-[#1f5a37]">
                                                    {formatIdNumber(
                                                        item.jumlah_disarankan,
                                                    )}{' '}
                                                    {item.satuan}
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-semibold text-[#17241b]">
                                                    {item.estimasi_biaya > 0
                                                        ? formatRupiah(
                                                              item.estimasi_biaya,
                                                          )
                                                        : '—'}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {availableRecommendations.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-5 py-10 text-center text-sm text-[#6b7c71]"
                                            >
                                                Belum ada rekomendasi pembelian
                                                yang menunggu pengajuan.{' '}
                                                <Link
                                                    href="/purchasing"
                                                    className="font-semibold text-[#1f5a37] underline"
                                                >
                                                    Buat evaluasi baru
                                                </Link>
                                                .
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#edf1ec] bg-[#fafcfa] px-5 py-4">
                            <span className="text-sm font-medium text-[#4d5f53]">
                                {selectedRecs.length} item dipilih
                            </span>
                            <div className="flex flex-wrap items-center gap-4">
                                <span className="text-sm text-[#4d5f53]">
                                    Total Estimasi:{' '}
                                    <strong className="text-base text-[#17241b]">
                                        {formatRupiah(selectedEstimate)}
                                    </strong>
                                </span>
                                <Button
                                    type="button"
                                    disabled={
                                        busyPlan || selectedRecs.length === 0
                                    }
                                    onClick={() => void submitQuickPlan()}
                                    className="h-10 rounded-xl bg-[#1f5a37] px-5 text-sm font-semibold text-white hover:bg-[#17462a]"
                                >
                                    <Send className="size-4" />
                                    {busyPlan
                                        ? 'Mengajukan...'
                                        : 'Ajukan ke Manager'}
                                </Button>
                            </div>
                        </div>
                    </section>

                    {notifications.length > 0 && (
                        <NotificationsCard
                            items={notifications}
                            onMarkRead={markNotificationRead}
                        />
                    )}
                </div>
            </>
        );
    }

    // ------------------------------------------------------------------
    // ROLE 3: KASIR — LAPORAN PENJUALAN & QUICK POS LAUNCH
    // ------------------------------------------------------------------
    if (role === 'KASIR') {
        return (
            <>
                <Head title="Laporan Penjualan Kasir" />
                <div className="frs-page space-y-6 p-5 md:p-7">
                    <PageHeading
                        title="Laporan Penjualan"
                        description="Ringkasan transaksi harian dan akses cepat ke Kasir (Point of Sale)"
                        action={
                            <Button
                                asChild
                                className="h-10 rounded-xl bg-[#1f5a37] px-5 text-sm font-semibold text-white hover:bg-[#17462a]"
                            >
                                <Link href="/orders">
                                    <Store className="size-4" />
                                    Buka Kasir (POS)
                                </Link>
                            </Button>
                        }
                    />

                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <KitchenKpiCard
                            icon={TrendingUp}
                            iconTone="bg-[#e8f3e7] text-[#1f5a37]"
                            label="Penjualan Hari Ini"
                            value={formatRupiah(summary.salesToday)}
                        />
                        <KitchenKpiCard
                            icon={ClipboardList}
                            iconTone="bg-[#e8f3e7] text-[#1f5a37]"
                            label="Transaksi Hari Ini"
                            value={`${summary.ordersToday} pesanan`}
                        />
                        <KitchenKpiCard
                            icon={CalendarClock}
                            iconTone="bg-[#fef3e2] text-[#d97706]"
                            label="Pesanan Diproses"
                            value={`${summary.ordersPending} pesanan`}
                        />
                        <KitchenKpiCard
                            icon={Utensils}
                            iconTone="bg-[#eef3ec] text-[#28593a]"
                            label="Menu Aktif"
                            value={`${summary.menus} menu`}
                        />
                    </section>

                    <section className="frs-panel p-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Tren Penjualan Menu (14 Hari Terakhir)
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Perbandingan porsi terjual aktual dan
                                    proyeksi kebutuhan
                                </p>
                            </div>
                            <Link
                                href="/orders?tab=history"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1f5a37] hover:underline"
                            >
                                Lihat Riwayat Transaksi
                                <ArrowRight className="size-3.5" />
                            </Link>
                        </div>
                        <PredictionChart
                            data={chartSeries}
                            summary={chartSummary}
                        />
                    </section>
                </div>
            </>
        );
    }

    // ------------------------------------------------------------------
    // ROLE 4: MANAGER DASHBOARD (Reference Panel 4)
    // ------------------------------------------------------------------
    const salesDelta = percentDelta(
        summary.salesThisMonth,
        summary.salesLastMonth,
    );
    const wasteDelta = percentDelta(
        summary.wasteThisMonth,
        summary.wasteLastMonth,
    );

    // ------------------------------------------------------------------
    // ROLE 4: MANAGER — LAPORAN OPERASIONAL (?tab=reports)
    // ------------------------------------------------------------------
    if (queryTab === 'reports') {
        const totalActualPortions = displayedChart.reduce(
            (sum, row) => sum + Number(row.aktual),
            0,
        );
        const totalPredictedPortions = displayedChart.reduce(
            (sum, row) => sum + Number(row.prediksi),
            0,
        );
        const totalRecommendationCost = recommendations.reduce(
            (sum, item) => sum + Number(item.estimasi_biaya ?? 0),
            0,
        );

        return (
            <>
                <Head title="Laporan Operasional" />
                <div className="frs-page space-y-6 p-5 md:p-7">
                    <PageHeading
                        title="Laporan Operasional"
                        description="Rekapitulasi penjualan, food waste, akurasi prediksi, dan risiko kedaluwarsa bahan"
                        action={
                            <>
                                <select
                                    id="report-period-mode"
                                    name="report_period_mode"
                                    aria-label="Pilih periode laporan"
                                    value={periodMode}
                                    onChange={(e) =>
                                        setPeriodMode(
                                            e.target.value as
                                                | 'bulanan'
                                                | 'mingguan',
                                        )
                                    }
                                    className="frs-select-compact print:hidden"
                                >
                                    <option value="bulanan">
                                        Periode: 14 Hari Terakhir
                                    </option>
                                    <option value="mingguan">
                                        Periode: 7 Hari Terakhir
                                    </option>
                                </select>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => window.print()}
                                    className="h-10 rounded-xl border-[#dce4da] bg-white px-4 text-xs font-semibold text-[#1f5a37] hover:bg-[#edf3eb] print:hidden"
                                >
                                    <Printer className="size-3.5" />
                                    Cetak Laporan
                                </Button>
                                <Link
                                    href={dashboard()}
                                    className="inline-flex h-10 items-center rounded-xl border border-[#dce4da] bg-white px-3.5 text-xs font-semibold text-[#2a3b30] hover:bg-[#f4f7f3] print:hidden"
                                >
                                    Kembali ke Dashboard
                                </Link>
                            </>
                        }
                    />

                    {/* Ringkasan Eksekutif Perbandingan Periode */}
                    <section className="frs-panel overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf1ec] px-5 py-4">
                            <div className="flex items-center gap-2.5">
                                <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                    <FileBarChart2 className="size-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        Ringkasan Performa ({monthLabel})
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        Perbandingan metrik operasional bulan
                                        ini terhadap bulan sebelumnya
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[600px] text-left text-sm">
                                <thead className="bg-[#f7f9f6] text-xs font-semibold text-[#5d6e63]">
                                    <tr>
                                        <th className="px-5 py-3">Indikator</th>
                                        <th className="px-4 py-3 text-right">
                                            Bulan Ini
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Bulan Lalu
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Perubahan / Status
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#edf1ec]">
                                    <tr>
                                        <td className="px-5 py-3.5 font-semibold text-[#17241b]">
                                            Total Penjualan
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-semibold text-[#17241b]">
                                            {formatRupiah(
                                                summary.salesThisMonth,
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-right text-[#647569]">
                                            {formatRupiah(
                                                summary.salesLastMonth,
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5 text-right font-semibold text-[#1f5a37]">
                                            {salesDelta !== null
                                                ? `${salesDelta >= 0 ? '+' : ''}${formatIdNumber(salesDelta)}%`
                                                : `${summary.ordersToday} pesanan hari ini`}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td className="px-5 py-3.5 font-semibold text-[#17241b]">
                                            Total Food Waste
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-semibold text-[#c94a38]">
                                            {formatIdNumber(
                                                summary.wasteThisMonth,
                                            )}{' '}
                                            kg
                                        </td>
                                        <td className="px-4 py-3.5 text-right text-[#647569]">
                                            {formatIdNumber(
                                                summary.wasteLastMonth,
                                            )}{' '}
                                            kg
                                        </td>
                                        <td className="px-5 py-3.5 text-right font-semibold text-[#4d5f53]">
                                            {wasteDelta !== null
                                                ? `${wasteDelta >= 0 ? '+' : ''}${formatIdNumber(wasteDelta)}%`
                                                : `${formatIdNumber(summary.wasteToday)} kg hari ini`}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td className="px-5 py-3.5 font-semibold text-[#17241b]">
                                            Waste Rate & Efisiensi Bahan
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-semibold text-[#17241b]">
                                            {formatIdNumber(
                                                summary.wasteRate,
                                                2,
                                            )}
                                            % waste
                                        </td>
                                        <td className="px-4 py-3.5 text-right text-[#647569]">
                                            {formatIdNumber(summary.efficiency)}
                                            % efisiensi
                                        </td>
                                        <td className="px-5 py-3.5 text-right text-xs font-semibold text-[#1f5a37]">
                                            {summary.menus} menu aktif ·{' '}
                                            {summary.ingredients} bahan ·{' '}
                                            {summary.suppliers} supplier
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </section>

                    {/* Rincian Tabel Aktual vs Prediksi */}
                    <section className="frs-panel overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf1ec] px-5 py-4">
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Rincian Penjualan Aktual vs Prediksi
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Total aktual{' '}
                                    {formatIdNumber(totalActualPortions)} porsi
                                    · Total prediksi{' '}
                                    {formatIdNumber(totalPredictedPortions)}{' '}
                                    porsi
                                </p>
                            </div>
                            <Link
                                href="/forecasts"
                                className="text-xs font-semibold text-[#1f5a37] hover:underline print:hidden"
                            >
                                Buka Halaman Prediksi →
                            </Link>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[540px] text-left text-sm">
                                <thead className="bg-[#f7f9f6] text-xs font-semibold text-[#5d6e63]">
                                    <tr>
                                        <th className="px-5 py-3">Tanggal</th>
                                        <th className="px-4 py-3 text-right">
                                            Aktual (Porsi)
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Prediksi (Porsi)
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Selisih
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#edf1ec]">
                                    {displayedChart.map((point) => {
                                        const diff =
                                            Number(point.aktual) -
                                            Number(point.prediksi);
                                        return (
                                            <tr key={point.date}>
                                                <td className="px-5 py-3 font-medium text-[#17241b]">
                                                    {point.label} ({point.date})
                                                </td>
                                                <td className="px-4 py-3 text-right font-semibold text-[#17241b]">
                                                    {formatIdNumber(
                                                        point.aktual,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right text-[#647569]">
                                                    {formatIdNumber(
                                                        point.prediksi,
                                                    )}
                                                </td>
                                                <td
                                                    className={`px-5 py-3 text-right font-semibold ${
                                                        diff >= 0
                                                            ? 'text-[#1f5a37]'
                                                            : 'text-[#c94a38]'
                                                    }`}
                                                >
                                                    {diff >= 0 ? '+' : ''}
                                                    {formatIdNumber(diff)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {displayedChart.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={4}
                                                className="px-5 py-8 text-center text-sm text-[#6b7c71]"
                                            >
                                                Belum ada data penjualan atau
                                                prediksi pada periode ini.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    {/* Laporan Risiko Food Waste & Rekomendasi Pengadaan */}
                    <section className="grid gap-5 xl:grid-cols-2">
                        <article className="frs-panel overflow-hidden">
                            <div className="flex items-center justify-between border-b border-[#edf1ec] px-5 py-4">
                                <h3 className="text-sm font-bold text-[#17241b]">
                                    Risiko Kedaluwarsa Bahan (7 Hari)
                                </h3>
                                <span className="text-xs font-semibold text-[#c93b2b]">
                                    {expiringBatches.length} batch
                                </span>
                            </div>
                            <div className="divide-y divide-[#edf1ec]">
                                {expiringBatches.map((batch) => {
                                    const days = daysUntil(
                                        batch.tanggal_kedaluwarsa,
                                    );
                                    return (
                                        <div
                                            key={batch.batch_id}
                                            className="flex items-center justify-between px-5 py-3 text-sm"
                                        >
                                            <div>
                                                <p className="font-semibold text-[#17241b]">
                                                    {batch.nama_bahan}
                                                </p>
                                                <p className="text-xs text-[#6f8075]">
                                                    {batch.batch_id} · Sisa{' '}
                                                    {formatIdNumber(
                                                        batch.jumlah_stok,
                                                    )}{' '}
                                                    {batch.satuan}
                                                </p>
                                            </div>
                                            <span className="rounded-full bg-[#fdeceb] px-3 py-1 text-xs font-semibold text-[#c93b2b]">
                                                {formatIdDate(
                                                    batch.tanggal_kedaluwarsa,
                                                )}{' '}
                                                ({Math.max(days, 0)} hr)
                                            </span>
                                        </div>
                                    );
                                })}
                                {expiringBatches.length === 0 && (
                                    <p className="px-5 py-7 text-center text-sm text-[#6b7c71]">
                                        Tidak ada batch mendekati kedaluwarsa.
                                    </p>
                                )}
                            </div>
                        </article>

                        <article className="frs-panel overflow-hidden">
                            <div className="flex items-center justify-between border-b border-[#edf1ec] px-5 py-4">
                                <h3 className="text-sm font-bold text-[#17241b]">
                                    Ringkasan Rekomendasi Pengadaan
                                </h3>
                                <span className="text-xs font-semibold text-[#1f5a37]">
                                    Est. {formatRupiah(totalRecommendationCost)}
                                </span>
                            </div>
                            <div className="divide-y divide-[#edf1ec]">
                                {recommendations.map((item) => (
                                    <div
                                        key={item.recommendation_id}
                                        className="flex items-center justify-between px-5 py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#17241b]">
                                                {item.nama_bahan}
                                            </p>
                                            <p className="text-xs text-[#6f8075]">
                                                Stok layak:{' '}
                                                {formatIdNumber(
                                                    item.stok_layak_pakai,
                                                )}{' '}
                                                {item.satuan} · Evaluasi{' '}
                                                {formatIdDate(
                                                    item.tanggal_evaluasi,
                                                )}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-[#e8f4e7] px-3 py-1 text-xs font-bold text-[#1f5a37]">
                                            {formatIdNumber(
                                                item.jumlah_disarankan,
                                            )}{' '}
                                            {item.satuan}
                                        </span>
                                    </div>
                                ))}
                                {recommendations.length === 0 && (
                                    <p className="px-5 py-7 text-center text-sm text-[#6b7c71]">
                                        Belum ada rekomendasi pengadaan.
                                    </p>
                                )}
                            </div>
                        </article>
                    </section>
                </div>
            </>
        );
    }

    return (
        <>
            <Head title="Dashboard Manager" />
            <div className="frs-page space-y-6 p-5 md:p-7">
                <PageHeading
                    title="Dashboard Manager"
                    description="Ringkasan operasional dan performa pengurangan food waste"
                    action={
                        <>
                            <select
                                id="dashboard-period-mode"
                                name="period_mode"
                                aria-label="Pilih periode"
                                value={periodMode}
                                onChange={(e) =>
                                    setPeriodMode(
                                        e.target.value as
                                            | 'bulanan'
                                            | 'mingguan',
                                    )
                                }
                                className="frs-select-compact"
                            >
                                <option value="bulanan">
                                    Periode: Bulanan
                                </option>
                                <option value="mingguan">
                                    Periode: Mingguan
                                </option>
                            </select>
                            <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#dce4da] bg-white px-3.5 text-xs font-semibold text-[#2a3b30] shadow-2xs">
                                <Calendar className="size-3.5 text-[#1f5a37]" />
                                {monthLabel}
                            </div>
                        </>
                    }
                />

                <Notice message={notice} />
                <Notice message={error} tone="error" />

                {/* Manager Notifications (prominent when opened via ?tab=notifications) */}
                {queryTab === 'notifications' && (
                    <NotificationsCard
                        items={notifications}
                        onMarkRead={markNotificationRead}
                    />
                )}

                <PasswordResetRequestsPanel
                    onFeedback={(msg, tone) => {
                        if (tone === 'error') {
                            setError(msg);
                            setNotice('');
                        } else {
                            setNotice(msg);
                            setError('');
                        }
                    }}
                />

                {/* 4 KPI Cards matching Reference Panel 4 */}
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <ManagerKpiCard
                        icon={TrendingUp}
                        iconTone="bg-[#e8f4e7] text-[#1f5a37]"
                        label="Total Penjualan"
                        value={formatRupiah(summary.salesThisMonth)}
                        trend={
                            salesDelta !== null
                                ? `${salesDelta >= 0 ? '+' : ''}${formatIdNumber(salesDelta)}% dari bulan lalu`
                                : `${summary.ordersToday} pesanan hari ini`
                        }
                        trendDirection={
                            salesDelta === null
                                ? 'up'
                                : salesDelta >= 0
                                  ? 'up'
                                  : 'down'
                        }
                        positive={salesDelta === null || salesDelta >= 0}
                    />
                    <ManagerKpiCard
                        icon={Utensils}
                        iconTone="bg-[#fef2e4] text-[#d97706]"
                        label="Total Food Waste"
                        value={`${formatIdNumber(summary.wasteThisMonth)} kg`}
                        trend={
                            wasteDelta !== null
                                ? `${wasteDelta > 0 ? '+' : ''}${formatIdNumber(wasteDelta)}% dari bulan lalu`
                                : `${formatIdNumber(summary.wasteToday)} kg tercatat hari ini`
                        }
                        trendDirection={
                            wasteDelta !== null && wasteDelta > 0
                                ? 'up'
                                : 'down'
                        }
                        positive={wasteDelta === null || wasteDelta <= 0}
                    />
                    <ManagerKpiCard
                        icon={Gauge}
                        iconTone="bg-[#fef3e2] text-[#d97706]"
                        label="Waste Rate"
                        value={`${formatIdNumber(summary.wasteRate, 2)}%`}
                        trend={`${summary.expiringSoon} batch hampir kedaluwarsa`}
                        trendDirection="down"
                        positive={summary.wasteRate <= 5}
                    />
                    <ManagerKpiCard
                        icon={Leaf}
                        iconTone="bg-[#e8f4e7] text-[#1f5a37]"
                        label="Efisiensi Bahan Baku"
                        value={`${formatIdNumber(summary.efficiency)}%`}
                        trend={`${summary.plansPending} purchase plan menunggu`}
                        trendDirection="up"
                        positive={summary.efficiency >= 90}
                    />
                </section>

                {/* Manager User Role Management (when accessed from Master Data -> Pengguna & Role) */}
                {queryTab === 'users' && (
                    <section className="frs-panel overflow-hidden">
                        <div className="flex items-center justify-between border-b border-[#edf1ec] px-5 py-4">
                            <div className="flex items-center gap-2.5">
                                <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                    <Users className="size-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        Manajemen Pengguna & Role
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        Atur peran akun operasional FRS
                                    </p>
                                </div>
                            </div>
                            <Link
                                href={dashboard()}
                                className="text-xs font-semibold text-[#1f5a37] hover:underline"
                            >
                                Tutup Panel
                            </Link>
                        </div>
                        <div className="divide-y divide-[#edf1ec]">
                            {loadingUsers ? (
                                <p className="p-6 text-sm text-[#647569]">
                                    Memuat daftar pengguna...
                                </p>
                            ) : (
                                users.map((u) => (
                                    <div
                                        key={u.id}
                                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                                    >
                                        <div>
                                            <p className="text-sm font-semibold text-[#17241b]">
                                                {u.name}
                                            </p>
                                            <p className="text-xs text-[#647569]">
                                                {u.email}
                                            </p>
                                        </div>
                                        <select
                                            id={`dashboard-user-role-${u.id}`}
                                            name={`user_role_${u.id}`}
                                            aria-label={`Role untuk ${u.name}`}
                                            value={u.role}
                                            onChange={(e) =>
                                                void updateUserRole(
                                                    u.id,
                                                    e.target.value,
                                                )
                                            }
                                            className="frs-select-compact h-9 min-h-9"
                                        >
                                            <option value="MANAGER">
                                                Manager
                                            </option>
                                            <option value="KASIR">Kasir</option>
                                            <option value="PURCHASING_STAFF">
                                                Purchasing Staff
                                            </option>
                                            <option value="KITCHEN_STAFF">
                                                Kitchen Staff
                                            </option>
                                        </select>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>
                )}

                {/* Chart + Top Menu Berpotensi Food Waste matching Reference Panel 4 */}
                <section className="grid gap-5 xl:grid-cols-[1.45fr_0.95fr]">
                    <article className="frs-panel p-5">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-base font-bold text-[#17241b]">
                                Prediksi vs Aktual Penjualan Menu
                            </h2>
                            <Link
                                href="/forecasts"
                                className="text-xs font-semibold text-[#1f5a37] hover:underline"
                            >
                                Jalankan Prediksi →
                            </Link>
                        </div>
                        <PredictionChart
                            data={displayedChart}
                            summary={chartSummary}
                        />
                    </article>

                    <article className="frs-panel flex flex-col justify-between p-5">
                        <div>
                            <div className="flex items-start justify-between gap-2">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Top Menu Berpotensi Food Waste
                                </h2>
                            </div>
                            <p className="mt-1 text-right text-[11px] font-medium text-[#7c8c81]">
                                Berlebih vs prediksi / waste bahan
                            </p>

                            <div className="mt-3 divide-y divide-[#eef2ec]">
                                {topWasteMenus.slice(0, 4).map((item, idx) => (
                                    <div
                                        key={item.menu_id}
                                        className="flex items-center gap-3.5 py-3.5"
                                    >
                                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#edf3eb] text-xs font-bold text-[#2b5239]">
                                            {idx + 1}
                                        </span>
                                        <img
                                            src={getMenuImage(item.nama_menu)}
                                            alt={item.nama_menu}
                                            className="size-11 shrink-0 rounded-full border border-[#e6ece4] object-cover"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-[#17241b]">
                                                {item.nama_menu}
                                            </p>
                                            <p className="text-xs text-[#6f8075]">
                                                {formatRupiah(item.harga_jual)}
                                            </p>
                                        </div>
                                        <span className="text-sm font-bold whitespace-nowrap text-[#c94a38]">
                                            {formatIdNumber(item.total_waste)}{' '}
                                            kg
                                        </span>
                                    </div>
                                ))}

                                {topWasteMenus.length === 0 && (
                                    <p className="py-8 text-center text-sm text-[#6b7c71]">
                                        Belum ada data menu aktif.
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[#edf1ec] pt-3.5 text-xs">
                            <span className="text-[#647569]">
                                {summary.plansPending} purchase plan menunggu
                                persetujuan
                            </span>
                            <Link
                                href="/purchasing"
                                className="font-semibold text-[#1f5a37] hover:underline"
                            >
                                Tinjau Plan →
                            </Link>
                        </div>
                    </article>
                </section>

                {/* Operational Secondary Alerts Row */}
                <section className="grid gap-5 xl:grid-cols-2">
                    <article className="frs-panel overflow-hidden">
                        <div className="flex items-center justify-between border-b border-[#edf1ec] px-5 py-4">
                            <h3 className="text-sm font-bold text-[#17241b]">
                                Bahan Hampir Kedaluwarsa (7 Hari)
                            </h3>
                            <Link
                                href="/inventory?tab=stock"
                                className="text-xs font-semibold text-[#1f5a37] hover:underline"
                            >
                                Lihat Inventori
                            </Link>
                        </div>
                        <div className="divide-y divide-[#edf1ec]">
                            {expiringBatches.slice(0, 4).map((batch) => {
                                const days = daysUntil(
                                    batch.tanggal_kedaluwarsa,
                                );
                                return (
                                    <div
                                        key={batch.batch_id}
                                        className="flex items-center justify-between px-5 py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#17241b]">
                                                {batch.nama_bahan}
                                            </p>
                                            <p className="text-xs text-[#6f8075]">
                                                {formatIdNumber(
                                                    batch.jumlah_stok,
                                                )}{' '}
                                                {batch.satuan} ·{' '}
                                                {batch.batch_id}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-[#fdeceb] px-3 py-1 text-xs font-semibold text-[#c93b2b]">
                                            {formatIdDate(
                                                batch.tanggal_kedaluwarsa,
                                            )}{' '}
                                            ({Math.max(days, 0)} hr)
                                        </span>
                                    </div>
                                );
                            })}
                            {expiringBatches.length === 0 && (
                                <p className="px-5 py-7 text-center text-sm text-[#6b7c71]">
                                    Tidak ada batch mendekati kedaluwarsa.
                                </p>
                            )}
                        </div>
                    </article>

                    <article className="frs-panel overflow-hidden">
                        <div className="flex items-center justify-between border-b border-[#edf1ec] px-5 py-4">
                            <h3 className="text-sm font-bold text-[#17241b]">
                                Rekomendasi Pembelian Terbaru
                            </h3>
                            <Link
                                href="/purchasing"
                                className="text-xs font-semibold text-[#1f5a37] hover:underline"
                            >
                                Kelola Pengadaan
                            </Link>
                        </div>
                        <div className="divide-y divide-[#edf1ec]">
                            {recommendations.slice(0, 4).map((item) => (
                                <div
                                    key={item.recommendation_id}
                                    className="flex items-center justify-between px-5 py-3 text-sm"
                                >
                                    <div>
                                        <p className="font-semibold text-[#17241b]">
                                            {item.nama_bahan}
                                        </p>
                                        <p className="text-xs text-[#6f8075]">
                                            Evaluasi{' '}
                                            {formatIdDate(
                                                item.tanggal_evaluasi,
                                            )}
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-[#e8f4e7] px-3 py-1 text-xs font-bold text-[#1f5a37]">
                                        {formatIdNumber(item.jumlah_disarankan)}{' '}
                                        {item.satuan}
                                    </span>
                                </div>
                            ))}
                            {recommendations.length === 0 && (
                                <p className="px-5 py-7 text-center text-sm text-[#6b7c71]">
                                    Belum ada rekomendasi pembelian tercatat.
                                </p>
                            )}
                        </div>
                    </article>
                </section>
                {/* Manager Notifications summary on default dashboard when notifications exist */}
                {queryTab !== 'notifications' && notifications.length > 0 && (
                    <NotificationsCard
                        items={notifications}
                        onMarkRead={markNotificationRead}
                    />
                )}
            </div>
        </>
    );
}

function ManagerKpiCard({
    icon: Icon,
    iconTone,
    label,
    value,
    trend,
    trendDirection,
    positive,
}: {
    icon: typeof TrendingUp;
    iconTone: string;
    label: string;
    value: string;
    trend: string;
    trendDirection: 'up' | 'down';
    positive: boolean;
}) {
    return (
        <article className="frs-kpi-card">
            <div className="flex items-center gap-3.5">
                <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-full ${iconTone}`}
                >
                    <Icon className="size-5" />
                </span>
                <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#647569]">
                        {label}
                    </p>
                    <p className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-[#142319] sm:text-[1.35rem]">
                        {value}
                    </p>
                </div>
            </div>
            <div
                className={`mt-3 flex items-center gap-1 text-xs font-semibold ${
                    positive ? 'text-[#2c7a45]' : 'text-[#c94a38]'
                }`}
            >
                {trendDirection === 'up' ? (
                    <ArrowUp className="size-3.5 shrink-0" />
                ) : (
                    <ArrowDown className="size-3.5 shrink-0" />
                )}
                <span className="truncate">{trend}</span>
            </div>
        </article>
    );
}

function KitchenKpiCard({
    icon: Icon,
    iconTone,
    label,
    value,
}: {
    icon: typeof Boxes;
    iconTone: string;
    label: string;
    value: string;
}) {
    return (
        <article className="frs-kpi-card flex items-center gap-4">
            <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${iconTone}`}
            >
                <Icon className="size-5" />
            </span>
            <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#647569]">
                    {label}
                </p>
                <p className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-[#142319]">
                    {value}
                </p>
            </div>
        </article>
    );
}

function NotificationsCard({
    items,
    onMarkRead,
}: {
    items: NotificationItem[];
    onMarkRead: (id: number) => Promise<void>;
}) {
    return (
        <section className="frs-panel overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-[#edf1ec] px-5 py-4">
                <Bell className="size-4 text-[#1f5a37]" />
                <h2 className="text-sm font-bold text-[#17241b]">
                    Notifikasi Terbaru
                </h2>
            </div>
            <div className="divide-y divide-[#edf1ec]">
                {items.map((item) => (
                    <div
                        key={item.id}
                        className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm ${
                            item.sudah_dibaca ? 'bg-white' : 'bg-[#f4f9f3]'
                        }`}
                    >
                        <p className="text-[#1e2d24]">{item.pesan}</p>
                        {item.sudah_dibaca ? (
                            <span className="inline-flex items-center gap-1 text-xs text-[#75877b]">
                                <CheckCircle2 className="size-3.5" />
                                Dibaca
                            </span>
                        ) : (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void onMarkRead(item.id)}
                                className="h-8 rounded-lg text-xs"
                            >
                                Tandai dibaca
                            </Button>
                        )}
                    </div>
                ))}
                {items.length === 0 && (
                    <p className="px-5 py-6 text-center text-sm text-[#6b7c71]">
                        Belum ada notifikasi.
                    </p>
                )}
            </div>
        </section>
    );
}

Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
