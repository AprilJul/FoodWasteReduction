import { Head, usePage } from '@inertiajs/react';
import {
    Calendar,
    CalendarDays,
    Check,
    ClipboardCheck,
    Pencil,
    Plus,
    Save,
    Send,
    ShoppingCart,
    Trash2,
    Truck,
    X,
} from 'lucide-react';
import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    type FormEvent,
} from 'react';
import { EmptyState } from '@/components/frs/empty-state';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';
import {
    formatIdDate,
    formatIdNumber,
    formatRupiah,
    getIngredientVisual,
} from '@/lib/frs-media';

type Supplier = {
    supplier_id: string;
    nama_supplier: string;
    lama_pengiriman: number;
    kontak: string | null;
};

type Ingredient = { ingredient_id: string; nama_bahan: string; satuan: string };

type Recommendation = {
    recommendation_id: string;
    ingredient_id: string;
    nama_bahan: string;
    satuan: string;
    kebutuhan_siklus: string;
    safety_stock: string;
    target_stock: string;
    stok_layak_pakai: string;
    jumlah_disarankan: string;
    tanggal_evaluasi: string;
};

type PlanItem = {
    recommendation_id?: string | null;
    ingredient_id: string;
    nama_bahan: string;
    satuan: string;
    jumlah_disarankan: string;
    jumlah_disetujui?: string | null;
};

type Plan = {
    id: number;
    status: string;
    is_active?: boolean;
    tanggal_evaluasi: string;
    periode_mulai: string;
    periode_selesai: string;
    tanggal_beli_disarankan: string | null;
    tanggal_beli_disetujui?: string | null;
    alasan_penolakan?: string | null;
    recommendations?: PlanItem[];
};

type Schedule = {
    schedule_id: number;
    hari_pembelian: string;
    panjang_siklus_hari: number;
    aktif: boolean;
};

type PurchaseRecord = {
    purchase_id: string;
    supplier_id: string;
    nama_supplier: string;
    tanggal_pembelian: string;
    harga_total: string | null;
};

type PageData<T> = { data: T[] };

type PurchasingTab =
    | 'plan'
    | 'approvals'
    | 'schedules'
    | 'purchases'
    | 'suppliers';

const planStatusTone: Record<string, string> = {
    MENUNGGU: 'bg-[#fef3e2] text-[#b45309]',
    DISETUJUI: 'bg-[#e8f4e7] text-[#1f5a37]',
    DITOLAK: 'bg-[#fdeceb] text-[#c93b2b]',
};

export default function PurchasingPage() {
    const page = usePage();
    const { auth } = page.props;
    const isPurchasingStaff = auth.user.role === 'PURCHASING_STAFF';
    const canManage = auth.user.role === 'MANAGER';

    const urlTab = useMemo(() => {
        const search = page.url.split('?')[1] ?? '';
        return new URLSearchParams(search).get('tab') ?? '';
    }, [page.url]);

    const resolveTab = useCallback(
        (tab: string): PurchasingTab => {
            if (isPurchasingStaff) {
                if (tab === 'purchases') return 'purchases';
                if (tab === 'suppliers') return 'suppliers';
                return 'approvals';
            }
            if (tab === 'plans') return 'approvals';
            if (tab === 'schedules') return 'schedules';
            return 'plan';
        },
        [isPurchasingStaff],
    );

    const [activeTab, setActiveTab] = useState<PurchasingTab>(() =>
        resolveTab(urlTab),
    );

    useEffect(() => {
        setActiveTab(resolveTab(urlTab));
    }, [urlTab, resolveTab]);

    const todayDate = new Date().toISOString().slice(0, 10);
    const defaultEndDate = new Date(Date.now() + 6 * 86_400_000)
        .toISOString()
        .slice(0, 10);

    const [periodeMulai, setPeriodeMulai] = useState(todayDate);
    const [periodeSelesai, setPeriodeSelesai] = useState(defaultEndDate);
    const [showCreateRec, setShowCreateRec] = useState(false);
    const [confirmDeleteRec, setConfirmDeleteRec] =
        useState<Recommendation | null>(null);

    // Edit existing Purchase Plan state (Manager only)
    const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
    const [editStartDate, setEditStartDate] = useState('');
    const [editEndDate, setEditEndDate] = useState('');
    const [editItems, setEditItems] = useState<
        Array<{
            recommendation_id?: string | null;
            ingredient_id: string;
            nama_bahan: string;
            satuan: string;
            jumlah_disarankan: string;
        }>
    >([]);
    const [newEditIngredientId, setNewEditIngredientId] = useState('');
    const [newEditQty, setNewEditQty] = useState('');

    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [recommendations, setRecommendations] = useState<Recommendation[]>(
        [],
    );
    const [plans, setPlans] = useState<Plan[]>([]);
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);

    // Forms state
    const [supplierName, setSupplierName] = useState('');
    const [leadTime, setLeadTime] = useState('1');
    const [contact, setContact] = useState('');
    const [day, setDay] = useState('SENIN');
    const [cycleDays, setCycleDays] = useState('');
    const [approvalDates, setApprovalDates] = useState<Record<number, string>>(
        {},
    );
    const [selectedRecommendations, setSelectedRecommendations] = useState<
        string[]
    >([]);

    const [recIngredientId, setRecIngredientId] = useState('');
    const [recScheduleId, setRecScheduleId] = useState('');
    const [cycleDemand, setCycleDemand] = useState('');
    const [safetyStock, setSafetyStock] = useState('');
    const [usableStock, setUsableStock] = useState('');
    const [recommendedQuantity, setRecommendedQuantity] = useState('');

    const [supplierId, setSupplierId] = useState('');
    const [ingredientId, setIngredientId] = useState('');
    const [planId, setPlanId] = useState('');
    const [quantity, setQuantity] = useState('');
    const [unitPrice, setUnitPrice] = useState('');

    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const [
                supplierResponse,
                ingredientResponse,
                recommendationResponse,
                planResponse,
                scheduleResponse,
                purchaseResponse,
            ] = await Promise.all([
                isPurchasingStaff
                    ? frsApi<PageData<Supplier>>('/api/suppliers')
                    : Promise.resolve<PageData<Supplier>>({ data: [] }),
                frsApi<PageData<Ingredient>>('/api/ingredients'),
                frsApi<PageData<Recommendation>>('/api/recommendations'),
                frsApi<PageData<Plan>>('/api/purchase-plans'),
                frsApi<Schedule[]>('/api/purchase-schedules'),
                frsApi<PageData<PurchaseRecord>>('/api/purchases'),
            ]);
            setSuppliers(supplierResponse.data);
            setIngredients(ingredientResponse.data);
            setRecommendations(recommendationResponse.data);
            setPlans(planResponse.data);
            setSchedules(scheduleResponse);
            setPurchases(purchaseResponse.data);

            if (!supplierId && supplierResponse.data.length) {
                setSupplierId(supplierResponse.data[0].supplier_id);
            }
            if (!ingredientId && ingredientResponse.data.length) {
                setIngredientId(ingredientResponse.data[0].ingredient_id);
            }
            if (!planId && planResponse.data.length) {
                setPlanId(
                    String(
                        planResponse.data.find(
                            (plan) => plan.status === 'DISETUJUI',
                        )?.id ?? '',
                    ),
                );
            }
            if (!recIngredientId && ingredientResponse.data.length) {
                setRecIngredientId(ingredientResponse.data[0].ingredient_id);
            }
            if (!recScheduleId && scheduleResponse.length) {
                const activeSchedule = scheduleResponse.find(
                    (item) => item.aktif,
                );
                if (activeSchedule) {
                    setRecScheduleId(String(activeSchedule.schedule_id));
                }
            }
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [
        ingredientId,
        isPurchasingStaff,
        planId,
        recIngredientId,
        recScheduleId,
        supplierId,
    ]);

    useEffect(() => {
        void load();
    }, [load]);

    const isPeriodValid =
        periodeMulai !== '' &&
        periodeSelesai !== '' &&
        periodeMulai <= periodeSelesai;

    const dateRangeLabel = useMemo(() => {
        if (!periodeMulai || !periodeSelesai) return 'Pilih periode';
        return `${formatIdDate(periodeMulai)} – ${formatIdDate(periodeSelesai)}`;
    }, [periodeMulai, periodeSelesai]);

    function toggleRecommendation(id: string) {
        setSelectedRecommendations((current) =>
            current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id],
        );
    }

    async function createPlan() {
        if (selectedRecommendations.length === 0) return;
        if (!isPeriodValid) {
            setError(
                'Tanggal mulai periode tidak boleh lebih besar dari tanggal berakhir.',
            );
            return;
        }
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi('/api/purchase-plans', {
                method: 'POST',
                body: JSON.stringify({
                    tanggal_evaluasi: todayDate,
                    periode_mulai: periodeMulai,
                    periode_selesai: periodeSelesai,
                    recommendation_ids: selectedRecommendations,
                }),
            });
            setSelectedRecommendations([]);
            setMessage('Purchase plan berhasil dibuat dan otomatis disetujui.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function deleteDraftRecommendation(rec: Recommendation) {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi(`/api/recommendations/${rec.recommendation_id}`, {
                method: 'DELETE',
            });
            setSelectedRecommendations((prev) =>
                prev.filter((id) => id !== rec.recommendation_id),
            );
            setConfirmDeleteRec(null);
            setMessage(
                `Bahan baku ${rec.nama_bahan} berhasil dihapus dari daftar draft.`,
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    function startEditPlan(plan: Plan) {
        setEditingPlanId(plan.id);
        setEditStartDate(plan.periode_mulai.slice(0, 10));
        setEditEndDate(plan.periode_selesai.slice(0, 10));
        setEditItems(
            (plan.recommendations ?? []).map((item) => ({
                recommendation_id: item.recommendation_id ?? null,
                ingredient_id: item.ingredient_id,
                nama_bahan: item.nama_bahan,
                satuan: item.satuan,
                jumlah_disarankan: String(
                    item.jumlah_disetujui ?? item.jumlah_disarankan,
                ),
            })),
        );
        setNewEditIngredientId(ingredients[0]?.ingredient_id ?? '');
        setNewEditQty('');
        setError('');
        setMessage('');
    }

    function addIngredientToEditPlan() {
        if (!newEditIngredientId || !newEditQty || Number(newEditQty) <= 0) {
            return;
        }
        const ing = ingredients.find(
            (i) => i.ingredient_id === newEditIngredientId,
        );
        if (!ing) return;

        setEditItems((prev) => [
            ...prev,
            {
                recommendation_id: null,
                ingredient_id: ing.ingredient_id,
                nama_bahan: ing.nama_bahan,
                satuan: ing.satuan,
                jumlah_disarankan: newEditQty,
            },
        ]);
        setNewEditQty('');
    }

    async function saveEditPlan(planIdToUpdate: number) {
        if (!editStartDate || !editEndDate || editStartDate > editEndDate) {
            setError(
                'Tanggal mulai periode tidak boleh lebih besar dari tanggal berakhir.',
            );
            return;
        }
        if (editItems.length === 0) {
            setError('Purchase plan harus memiliki minimal satu bahan baku.');
            return;
        }

        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi(`/api/purchase-plans/${planIdToUpdate}`, {
                method: 'PUT',
                body: JSON.stringify({
                    periode_mulai: editStartDate,
                    periode_selesai: editEndDate,
                    items: editItems.map((item) => ({
                        recommendation_id: item.recommendation_id ?? null,
                        ingredient_id: item.ingredient_id,
                        jumlah_disarankan: Number(item.jumlah_disarankan),
                    })),
                }),
            });
            setEditingPlanId(null);
            setMessage(
                `Purchase Plan #${planIdToUpdate} berhasil diperbarui dan notifikasi dikirim ke Purchasing Staff.`,
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function createRecommendation(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi('/api/recommendations', {
                method: 'POST',
                body: JSON.stringify({
                    recommendation_id: newFrsId('PRC'),
                    ingredient_id: recIngredientId,
                    schedule_id: Number(recScheduleId),
                    tanggal_evaluasi: new Date().toISOString().slice(0, 10),
                    kebutuhan_siklus: Number(cycleDemand),
                    safety_stock: Number(safetyStock),
                    stok_layak_pakai: Number(usableStock),
                    jumlah_disarankan: Number(recommendedQuantity),
                }),
            });
            setCycleDemand('');
            setSafetyStock('');
            setUsableStock('');
            setRecommendedQuantity('');
            setShowCreateRec(false);
            setMessage(
                'Rekomendasi pembelian berhasil ditambahkan ke tabel Purchase Plan.',
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    function resolvedApprovalDate(plan: Plan): string {
        const chosen = approvalDates[plan.id];
        if (chosen && chosen >= todayDate) return chosen;
        if (
            plan.tanggal_beli_disarankan &&
            plan.tanggal_beli_disarankan >= todayDate
        ) {
            return plan.tanggal_beli_disarankan;
        }
        return todayDate;
    }

    async function decide(plan: Plan, action: 'approve' | 'reject') {
        setError('');
        setMessage('');
        try {
            await frsApi(`/api/purchase-plans/${plan.id}/${action}`, {
                method: 'POST',
                body: JSON.stringify(
                    action === 'approve'
                        ? {
                              tanggal_beli: resolvedApprovalDate(plan),
                          }
                        : { alasan: 'Ditolak melalui panel Purchase Plan.' },
                ),
            });
            setMessage(
                action === 'approve'
                    ? `Purchase plan #${plan.id} disetujui.`
                    : `Purchase plan #${plan.id} ditolak.`,
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    async function createPurchase(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!planId) {
            setError(
                'Pilih Purchase Plan yang sudah disetujui terlebih dahulu.',
            );
            return;
        }
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi('/api/purchases', {
                method: 'POST',
                body: JSON.stringify({
                    purchase_id: newFrsId('PUR'),
                    supplier_id: supplierId,
                    purchase_plan_id: Number(planId),
                    tanggal_pembelian: new Date().toISOString().slice(0, 10),
                    details: [
                        {
                            purchase_detail_id: newFrsId('PDT'),
                            ingredient_id: ingredientId,
                            jumlah: Number(quantity),
                            harga_satuan: unitPrice ? Number(unitPrice) : null,
                        },
                    ],
                }),
            });
            setQuantity('');
            setUnitPrice('');
            setMessage('Transaksi pembelian berhasil dicatat.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function createSupplier(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi('/api/suppliers', {
                method: 'POST',
                body: JSON.stringify({
                    supplier_id: newFrsId('SUP', false),
                    nama_supplier: supplierName,
                    lama_pengiriman: Number(leadTime),
                    kontak: contact || null,
                }),
            });
            setSupplierName('');
            setContact('');
            setMessage('Supplier baru berhasil ditambahkan.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function createSchedule(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            const payload: Record<string, unknown> = {
                hari_pembelian: day,
                aktif: true,
            };
            if (cycleDays.trim() !== '') {
                payload.panjang_siklus_hari = Number(cycleDays);
            }
            await frsApi('/api/purchase-schedules', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            setCycleDays('');
            setMessage('Jadwal tinjau pembelian berhasil ditambahkan.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function toggleScheduleActive(schedule: Schedule) {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi(`/api/purchase-schedules/${schedule.schedule_id}`, {
                method: 'PATCH',
                body: JSON.stringify({ aktif: !schedule.aktif }),
            });
            setMessage(
                schedule.aktif
                    ? `Jadwal ${schedule.hari_pembelian} dinonaktifkan.`
                    : `Jadwal ${schedule.hari_pembelian} diaktifkan.`,
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function deleteSchedule(schedule: Schedule) {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi(`/api/purchase-schedules/${schedule.schedule_id}`, {
                method: 'DELETE',
            });
            setMessage(`Jadwal ${schedule.hari_pembelian} berhasil dihapus.`);
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    const pendingPlansCount = plans.filter(
        (p) => p.status === 'MENUNGGU',
    ).length;

    return (
        <>
            <Head title="Purchase Plan & Pengadaan" />
            <div className="frs-page space-y-6 p-5 md:p-7">
                {/* Header matching Reference Panel 5 */}
                <PageHeading
                    title="Purchase Plan"
                    description="Rencana pembelian bahan baku berdasarkan prediksi kebutuhan"
                    action={
                        <>
                            {canManage && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce4da] bg-white px-3 py-1.5 text-xs font-semibold text-[#2a3b30] shadow-2xs">
                                        <Calendar className="size-3.5 text-[#1f5a37]" />
                                        <span className="sr-only">
                                            Tanggal mulai periode
                                        </span>
                                        <input
                                            type="date"
                                            aria-label="Tanggal mulai periode"
                                            value={periodeMulai}
                                            onChange={(e) =>
                                                setPeriodeMulai(e.target.value)
                                            }
                                            className="bg-transparent text-xs font-semibold text-[#2a3b30] focus:outline-none"
                                        />
                                        <span className="text-[#6b7c71]">
                                            –
                                        </span>
                                        <span className="sr-only">
                                            Tanggal berakhir periode
                                        </span>
                                        <input
                                            type="date"
                                            aria-label="Tanggal berakhir periode"
                                            min={periodeMulai}
                                            value={periodeSelesai}
                                            onChange={(e) =>
                                                setPeriodeSelesai(
                                                    e.target.value,
                                                )
                                            }
                                            className="bg-transparent text-xs font-semibold text-[#2a3b30] focus:outline-none"
                                        />
                                    </label>
                                    <Button
                                        type="button"
                                        onClick={() => {
                                            setActiveTab('plan');
                                            setShowCreateRec((prev) => !prev);
                                        }}
                                        className="h-10 rounded-xl bg-[#1f5a37] px-4 text-xs font-semibold text-white hover:bg-[#17462a]"
                                    >
                                        <Plus className="size-4" />
                                        Tambah Bahan
                                    </Button>
                                </div>
                            )}
                        </>
                    }
                />

                {/* Sub-navigation Tabs */}
                <div className="flex flex-wrap gap-2">
                    {(canManage
                        ? [
                              {
                                  id: 'plan' as const,
                                  label: `Rekomendasi (${recommendations.length})`,
                                  icon: ClipboardCheck,
                              },
                              {
                                  id: 'approvals' as const,
                                  label: `Daftar Plan (${pendingPlansCount} menunggu)`,
                                  icon: Check,
                              },
                              {
                                  id: 'schedules' as const,
                                  label: `Jadwal Pembelian (${schedules.length})`,
                                  icon: CalendarDays,
                              },
                          ]
                        : [
                              {
                                  id: 'approvals' as const,
                                  label: `Rencana Disetujui (${plans.length})`,
                                  icon: Check,
                              },
                              {
                                  id: 'purchases' as const,
                                  label: `Purchase Order (${purchases.length})`,
                                  icon: ShoppingCart,
                              },
                              {
                                  id: 'suppliers' as const,
                                  label: `Manajemen Supplier (${suppliers.length})`,
                                  icon: Truck,
                              },
                          ]
                    ).map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setActiveTab(id)}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                activeTab === id
                                    ? 'bg-[#1f5a37] text-white shadow-xs'
                                    : 'border border-[#dce4da] bg-white text-[#415347] hover:bg-[#ebf2e9]'
                            }`}
                        >
                            <Icon className="size-3.5" />
                            {label}
                        </button>
                    ))}
                </div>

                <Notice message={message} />
                <Notice message={error} tone="error" />

                {/* ====================================================== */}
                {/* TAB 1: PURCHASE PLAN TABLE (Exact Reference Panel 5)   */}
                {/* ====================================================== */}
                {activeTab === 'plan' && canManage && (
                    <div className="space-y-5">
                        {showCreateRec && canManage && (
                            <form
                                onSubmit={createRecommendation}
                                className="frs-panel p-5"
                            >
                                <div className="mb-4 flex items-center justify-between">
                                    <div>
                                        <h2 className="text-base font-bold text-[#17241b]">
                                            Tambah Item Evaluasi Pembelian
                                        </h2>
                                        <p className="text-xs text-[#647569]">
                                            Masukkan hasil prediksi kebutuhan
                                            siklus dan stok layak pakai saat ini
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowCreateRec(false)}
                                        className="rounded-lg p-1.5 text-[#6b7c71] hover:bg-[#eef2ec]"
                                    >
                                        <X className="size-4" />
                                    </button>
                                </div>
                                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-6">
                                    <label className="frs-field-label lg:col-span-2">
                                        Bahan Baku
                                        <select
                                            required
                                            className="frs-select"
                                            value={recIngredientId}
                                            onChange={(e) =>
                                                setRecIngredientId(
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            <option value="">
                                                Pilih bahan
                                            </option>
                                            {ingredients.map((item) => (
                                                <option
                                                    key={item.ingredient_id}
                                                    value={item.ingredient_id}
                                                >
                                                    {item.nama_bahan} (
                                                    {item.satuan})
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="frs-field-label lg:col-span-2">
                                        Jadwal Siklus
                                        <select
                                            required
                                            className="frs-select"
                                            value={recScheduleId}
                                            onChange={(e) =>
                                                setRecScheduleId(e.target.value)
                                            }
                                        >
                                            <option value="">
                                                Pilih jadwal aktif
                                            </option>
                                            {schedules
                                                .filter((s) => s.aktif)
                                                .map((item) => (
                                                    <option
                                                        key={item.schedule_id}
                                                        value={item.schedule_id}
                                                    >
                                                        {item.hari_pembelian} ·{' '}
                                                        {
                                                            item.panjang_siklus_hari
                                                        }{' '}
                                                        hari
                                                    </option>
                                                ))}
                                        </select>
                                    </label>
                                    <label className="frs-field-label">
                                        Kebutuhan Prediksi
                                        <Input
                                            required
                                            min="0"
                                            step="0.01"
                                            type="number"
                                            value={cycleDemand}
                                            onChange={(e) =>
                                                setCycleDemand(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <label className="frs-field-label">
                                        Safety Stock
                                        <Input
                                            required
                                            min="0"
                                            step="0.01"
                                            type="number"
                                            value={safetyStock}
                                            onChange={(e) =>
                                                setSafetyStock(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <label className="frs-field-label lg:col-span-2">
                                        Stok Saat Ini (Layak Pakai)
                                        <Input
                                            required
                                            min="0"
                                            step="0.01"
                                            type="number"
                                            value={usableStock}
                                            onChange={(e) =>
                                                setUsableStock(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <label className="frs-field-label lg:col-span-2">
                                        Kebutuhan Beli Disarankan
                                        <Input
                                            required
                                            min="0"
                                            step="0.01"
                                            type="number"
                                            value={recommendedQuantity}
                                            onChange={(e) =>
                                                setRecommendedQuantity(
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <div className="flex items-end lg:col-span-2">
                                        <Button
                                            type="submit"
                                            disabled={
                                                busy ||
                                                !ingredients.length ||
                                                !schedules.some((s) => s.aktif)
                                            }
                                            className="h-10 w-full rounded-xl bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                        >
                                            Simpan ke Rekomendasi
                                        </Button>
                                    </div>
                                </div>
                            </form>
                        )}

                        <section className="frs-panel overflow-hidden">
                            <div className="border-b border-[#edf1ec] px-5 py-4">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Rekomendasi Pembelian{' '}
                                    <span className="font-normal text-[#647569]">
                                        (Berdasarkan Prediksi Menu)
                                    </span>
                                </h2>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[540px] text-left text-sm">
                                    <thead className="bg-[#f7f9f6] text-xs font-semibold text-[#5d6e63]">
                                        <tr>
                                            <th className="w-12 px-5 py-3.5">
                                                <input
                                                    type="checkbox"
                                                    aria-label="Pilih semua item"
                                                    checked={
                                                        recommendations.length >
                                                            0 &&
                                                        selectedRecommendations.length ===
                                                            recommendations.length
                                                    }
                                                    onChange={(e) =>
                                                        setSelectedRecommendations(
                                                            e.target.checked
                                                                ? recommendations.map(
                                                                      (r) =>
                                                                          r.recommendation_id,
                                                                  )
                                                                : [],
                                                        )
                                                    }
                                                    className="size-4 rounded accent-[#1f5a37]"
                                                />
                                            </th>
                                            <th className="px-3 py-3.5">
                                                Nama Bahan Baku
                                            </th>
                                            <th className="px-4 py-3.5 text-right">
                                                Total Bahan Baku
                                            </th>
                                            <th className="w-24 px-5 py-3.5 text-right">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#edf1ec]">
                                        {recommendations.map((item) => {
                                            const checked =
                                                selectedRecommendations.includes(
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
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() =>
                                                                toggleRecommendation(
                                                                    item.recommendation_id,
                                                                )
                                                            }
                                                            className="size-4 rounded accent-[#1f5a37]"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <span
                                                                className={`flex size-9 items-center justify-center rounded-xl text-base ${visual.bg}`}
                                                            >
                                                                {visual.emoji}
                                                            </span>
                                                            <div>
                                                                <p className="font-semibold text-[#17241b]">
                                                                    {
                                                                        item.nama_bahan
                                                                    }
                                                                </p>
                                                                <p className="text-[11px] text-[#738378]">
                                                                    Evaluasi{' '}
                                                                    {formatIdDate(
                                                                        item.tanggal_evaluasi,
                                                                    )}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-bold text-[#1f5a37]">
                                                        {formatIdNumber(
                                                            item.jumlah_disarankan,
                                                        )}{' '}
                                                        {item.satuan}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            disabled={busy}
                                                            aria-label={`Hapus ${item.nama_bahan} dari draft`}
                                                            onClick={() =>
                                                                setConfirmDeleteRec(
                                                                    item,
                                                                )
                                                            }
                                                            className="h-8 rounded-lg px-2 text-xs text-[#c93b2b] hover:bg-[#fdeceb]"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}

                                        {recommendations.length === 0 && (
                                            <tr>
                                                <td colSpan={4}>
                                                    <EmptyState
                                                        title="Belum ada rekomendasi pembelian"
                                                        description="Tambahkan rekomendasi bahan baku berdasarkan hasil prediksi menu dengan menekan tombol + Tambah Bahan di atas."
                                                    />
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {confirmDeleteRec && (
                                <div className="border-t border-[#f3d4d0] bg-[#fef6f5] px-5 py-3.5">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <p className="text-xs font-medium text-[#8f261b]">
                                            Hapus{' '}
                                            <strong>
                                                {confirmDeleteRec.nama_bahan}
                                            </strong>{' '}
                                            (
                                            {formatIdNumber(
                                                confirmDeleteRec.jumlah_disarankan,
                                            )}{' '}
                                            {confirmDeleteRec.satuan}) dari
                                            daftar draft Purchase Plan?
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={busy}
                                                onClick={() =>
                                                    setConfirmDeleteRec(null)
                                                }
                                                className="h-8 rounded-lg text-xs"
                                            >
                                                Batal
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={busy}
                                                onClick={() =>
                                                    void deleteDraftRecommendation(
                                                        confirmDeleteRec,
                                                    )
                                                }
                                                className="h-8 rounded-lg bg-[#c93b2b] text-xs font-semibold text-white hover:bg-[#a62d20]"
                                            >
                                                Ya, Hapus
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Footer Action Bar */}
                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#edf1ec] bg-[#fafcfa] px-5 py-4">
                                <div className="space-y-0.5">
                                    <span className="text-sm font-medium text-[#4d5f53]">
                                        {selectedRecommendations.length} item
                                        dipilih · Periode:{' '}
                                        <strong className="text-[#142319]">
                                            {dateRangeLabel}
                                        </strong>
                                    </span>
                                    {!isPeriodValid && (
                                        <p className="text-xs font-medium text-[#c93b2b]">
                                            Tanggal mulai tidak boleh lebih
                                            besar dari tanggal berakhir.
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-4">
                                    {canManage && (
                                        <Button
                                            type="button"
                                            disabled={
                                                busy ||
                                                !isPeriodValid ||
                                                selectedRecommendations.length ===
                                                    0
                                            }
                                            onClick={() => void createPlan()}
                                            className="h-10 rounded-xl bg-[#1f5a37] px-5 text-sm font-semibold text-white hover:bg-[#17462a]"
                                        >
                                            <Send className="size-4" />
                                            Buat Purchase Plan
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </section>
                    </div>
                )}

                {/* ====================================================== */}
                {/* TAB 2: DAFTAR PURCHASE PLAN (MANAGER EDIT / READ-ONLY) */}
                {/* ====================================================== */}
                {activeTab === 'approvals' && (
                    <section className="frs-panel overflow-hidden">
                        <div className="border-b border-[#edf1ec] px-5 py-4">
                            <h2 className="text-base font-bold text-[#17241b]">
                                Daftar Purchase Plan
                            </h2>
                            <p className="text-xs text-[#647569]">
                                {canManage
                                    ? 'Manager dapat melihat dan mengedit Purchase Plan; perubahan akan langsung diberitahukan ke Purchasing Staff.'
                                    : 'Tampilan read-only daftar Purchase Plan yang telah disetujui Manager beserta detail bahan baku, periode, dan status.'}
                            </p>
                        </div>
                        <div className="divide-y divide-[#edf1ec]">
                            {plans.map((plan) => {
                                const isEditing = editingPlanId === plan.id;
                                const isActivePlan = plan.is_active !== false;

                                return (
                                    <div
                                        key={plan.id}
                                        className="space-y-3 px-5 py-4"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-4">
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-sm font-bold text-[#17241b]">
                                                        Purchase Plan #{plan.id}
                                                    </p>
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                            isActivePlan
                                                                ? 'bg-[#e8f4e7] text-[#1f5a37]'
                                                                : 'bg-[#eef1ee] text-[#5d6e63]'
                                                        }`}
                                                    >
                                                        {isActivePlan
                                                            ? 'Aktif'
                                                            : 'Nonaktif (Riwayat)'}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-xs text-[#647569]">
                                                    Periode{' '}
                                                    {formatIdDate(
                                                        plan.periode_mulai,
                                                    )}{' '}
                                                    –{' '}
                                                    {formatIdDate(
                                                        plan.periode_selesai,
                                                    )}{' '}
                                                    · Evaluasi{' '}
                                                    {formatIdDate(
                                                        plan.tanggal_evaluasi,
                                                    )}
                                                </p>
                                                {plan.alasan_penolakan && (
                                                    <p className="mt-1 text-xs text-[#c93b2b]">
                                                        Alasan penolakan:{' '}
                                                        {plan.alasan_penolakan}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                        planStatusTone[
                                                            plan.status
                                                        ] ??
                                                        'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    {plan.status}
                                                </span>
                                                {canManage && !isEditing && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            startEditPlan(plan)
                                                        }
                                                        className="h-8 rounded-lg border-[#dce4da] text-xs font-semibold"
                                                    >
                                                        <Pencil className="size-3.5" />
                                                        Edit Plan
                                                    </Button>
                                                )}
                                                {canManage &&
                                                    plan.status ===
                                                        'MENUNGGU' && (
                                                        <>
                                                            <Input
                                                                type="date"
                                                                min={todayDate}
                                                                aria-label={`Tanggal beli untuk Purchase Plan #${plan.id}`}
                                                                value={resolvedApprovalDate(
                                                                    plan,
                                                                )}
                                                                onChange={(e) =>
                                                                    setApprovalDates(
                                                                        (
                                                                            prev,
                                                                        ) => ({
                                                                            ...prev,
                                                                            [plan.id]:
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                        }),
                                                                    )
                                                                }
                                                                className="h-8 w-36 rounded-lg border-[#dce4da] bg-white text-xs"
                                                            />
                                                            <Button
                                                                size="sm"
                                                                onClick={() =>
                                                                    void decide(
                                                                        plan,
                                                                        'approve',
                                                                    )
                                                                }
                                                                className="h-8 rounded-lg bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                                            >
                                                                <Check className="size-3.5" />
                                                                Setujui
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() =>
                                                                    void decide(
                                                                        plan,
                                                                        'reject',
                                                                    )
                                                                }
                                                                className="h-8 rounded-lg border-[#dce4da] text-xs text-[#c93b2b] hover:bg-[#fdeceb]"
                                                            >
                                                                Tolak
                                                            </Button>
                                                        </>
                                                    )}
                                            </div>
                                        </div>

                                        {/* Detail Bahan Baku (Read-only view) */}
                                        {!isEditing &&
                                            plan.recommendations &&
                                            plan.recommendations.length > 0 && (
                                                <div className="rounded-xl border border-[#edf1ec] bg-[#fafcfa] p-3">
                                                    <div className="grid gap-1.5 sm:grid-cols-2">
                                                        {plan.recommendations.map(
                                                            (item, idx) => (
                                                                <div
                                                                    key={
                                                                        item.recommendation_id ??
                                                                        `${plan.id}-${idx}`
                                                                    }
                                                                    className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs"
                                                                >
                                                                    <span className="font-medium text-[#17241b]">
                                                                        {
                                                                            item.nama_bahan
                                                                        }
                                                                    </span>
                                                                    <span className="font-bold text-[#1f5a37]">
                                                                        {formatIdNumber(
                                                                            item.jumlah_disetujui ??
                                                                                item.jumlah_disarankan,
                                                                        )}{' '}
                                                                        {
                                                                            item.satuan
                                                                        }
                                                                    </span>
                                                                </div>
                                                            ),
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                        {/* Inline Edit Form (Manager Only) */}
                                        {canManage && isEditing && (
                                            <div className="space-y-3 rounded-xl border border-[#cfe0cf] bg-[#f7faf7] p-4">
                                                <div className="grid gap-3 sm:grid-cols-2">
                                                    <label className="frs-field-label">
                                                        Tanggal Mulai Periode
                                                        <Input
                                                            type="date"
                                                            value={
                                                                editStartDate
                                                            }
                                                            onChange={(e) =>
                                                                setEditStartDate(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="h-9 rounded-lg border-[#dce4da] bg-white text-xs"
                                                        />
                                                    </label>
                                                    <label className="frs-field-label">
                                                        Tanggal Berakhir Periode
                                                        <Input
                                                            type="date"
                                                            min={editStartDate}
                                                            value={editEndDate}
                                                            onChange={(e) =>
                                                                setEditEndDate(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="h-9 rounded-lg border-[#dce4da] bg-white text-xs"
                                                        />
                                                    </label>
                                                </div>

                                                <div className="space-y-2">
                                                    <p className="text-xs font-semibold text-[#2a3b30]">
                                                        Daftar Bahan Baku
                                                    </p>
                                                    {editItems.map(
                                                        (item, index) => (
                                                            <div
                                                                key={`${item.ingredient_id}-${index}`}
                                                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3eae2] bg-white px-3 py-2"
                                                            >
                                                                <span className="text-xs font-semibold text-[#17241b]">
                                                                    {
                                                                        item.nama_bahan
                                                                    }{' '}
                                                                    (
                                                                    {
                                                                        item.satuan
                                                                    }
                                                                    )
                                                                </span>
                                                                <div className="flex items-center gap-2">
                                                                    <Input
                                                                        type="number"
                                                                        min="0.0001"
                                                                        step="any"
                                                                        value={
                                                                            item.jumlah_disarankan
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            setEditItems(
                                                                                (
                                                                                    prev,
                                                                                ) =>
                                                                                    prev.map(
                                                                                        (
                                                                                            row,
                                                                                            i,
                                                                                        ) =>
                                                                                            i ===
                                                                                            index
                                                                                                ? {
                                                                                                      ...row,
                                                                                                      jumlah_disarankan:
                                                                                                          e
                                                                                                              .target
                                                                                                              .value,
                                                                                                  }
                                                                                                : row,
                                                                                    ),
                                                                            )
                                                                        }
                                                                        className="h-8 w-28 rounded-lg border-[#dce4da] text-right text-xs"
                                                                    />
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        disabled={
                                                                            editItems.length <=
                                                                            1
                                                                        }
                                                                        onClick={() =>
                                                                            setEditItems(
                                                                                (
                                                                                    prev,
                                                                                ) =>
                                                                                    prev.filter(
                                                                                        (
                                                                                            _,
                                                                                            i,
                                                                                        ) =>
                                                                                            i !==
                                                                                            index,
                                                                                    ),
                                                                            )
                                                                        }
                                                                        className="h-8 rounded-lg px-2 text-xs text-[#c93b2b] hover:bg-[#fdeceb]"
                                                                    >
                                                                        <Trash2 className="size-3.5" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>

                                                <div className="flex flex-wrap items-end gap-2 border-t border-[#e3eae2] pt-3">
                                                    <label className="frs-field-label min-w-[180px] flex-1">
                                                        Tambah Bahan Baku
                                                        <select
                                                            className="frs-select h-9 text-xs"
                                                            value={
                                                                newEditIngredientId
                                                            }
                                                            onChange={(e) =>
                                                                setNewEditIngredientId(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                        >
                                                            <option value="">
                                                                Pilih bahan
                                                            </option>
                                                            {ingredients.map(
                                                                (ing) => (
                                                                    <option
                                                                        key={
                                                                            ing.ingredient_id
                                                                        }
                                                                        value={
                                                                            ing.ingredient_id
                                                                        }
                                                                    >
                                                                        {
                                                                            ing.nama_bahan
                                                                        }{' '}
                                                                        (
                                                                        {
                                                                            ing.satuan
                                                                        }
                                                                        )
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>
                                                    </label>
                                                    <label className="frs-field-label w-28">
                                                        Jumlah
                                                        <Input
                                                            type="number"
                                                            min="0.0001"
                                                            step="any"
                                                            placeholder="0"
                                                            value={newEditQty}
                                                            onChange={(e) =>
                                                                setNewEditQty(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="h-9 rounded-lg border-[#dce4da] bg-white text-xs"
                                                        />
                                                    </label>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={
                                                            addIngredientToEditPlan
                                                        }
                                                        className="h-9 rounded-lg border-[#dce4da] bg-white text-xs font-semibold"
                                                    >
                                                        <Plus className="size-3.5" />
                                                        Tambah
                                                    </Button>
                                                </div>

                                                <div className="flex items-center justify-end gap-2 pt-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={busy}
                                                        onClick={() =>
                                                            setEditingPlanId(
                                                                null,
                                                            )
                                                        }
                                                        className="h-8 rounded-lg text-xs"
                                                    >
                                                        Batal
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        disabled={busy}
                                                        onClick={() =>
                                                            void saveEditPlan(
                                                                plan.id,
                                                            )
                                                        }
                                                        className="h-8 rounded-lg bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                                    >
                                                        <Save className="size-3.5" />
                                                        Simpan Perubahan
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                            {plans.length === 0 && (
                                <EmptyState
                                    title={
                                        canManage
                                            ? 'Belum ada purchase plan yang dibuat'
                                            : 'Belum ada rencana pembelian disetujui'
                                    }
                                    description={
                                        canManage
                                            ? 'Pilih rekomendasi bahan baku pada tab Rekomendasi, lalu buat purchase plan untuk ditinjau.'
                                            : 'Rencana pembelian yang telah dibuat dan disetujui oleh Manager akan tampil di sini sebagai acuan pencatatan Purchase Order.'
                                    }
                                    action={
                                        canManage ? (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() =>
                                                    setActiveTab('plan')
                                                }
                                                className="h-9 rounded-xl text-xs font-semibold"
                                            >
                                                Buka Rekomendasi Pembelian
                                            </Button>
                                        ) : undefined
                                    }
                                />
                            )}
                        </div>
                    </section>
                )}

                {/* ====================================================== */}
                {/* TAB 2B: JADWAL TINJAU PEMBELIAN (MANAGER)              */}
                {/* ====================================================== */}
                {activeTab === 'schedules' && canManage && (
                    <section className="frs-panel p-5">
                        <div className="mb-4 flex items-center gap-2.5">
                            <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                <CalendarDays className="size-4" />
                            </span>
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Jadwal Tinjau Pembelian
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Atur hari tinjau pembelian (Senin – Minggu)
                                    dan panjang siklus evaluasi stok
                                </p>
                            </div>
                        </div>

                        <form
                            onSubmit={createSchedule}
                            className="grid gap-3 border-b border-[#edf1ec] pb-5 sm:grid-cols-[minmax(0,1fr)_180px_auto]"
                        >
                            <label className="frs-field-label">
                                Hari Pembelian
                                <select
                                    className="frs-select"
                                    value={day}
                                    onChange={(e) => setDay(e.target.value)}
                                >
                                    <option value="SENIN">
                                        Senin · default siklus 2 hari
                                    </option>
                                    <option value="SELASA">
                                        Selasa · default siklus 2 hari
                                    </option>
                                    <option value="RABU">
                                        Rabu · default siklus 2 hari
                                    </option>
                                    <option value="KAMIS">
                                        Kamis · default siklus 2 hari
                                    </option>
                                    <option value="JUMAT">
                                        Jumat · default siklus 2 hari
                                    </option>
                                    <option value="SABTU">
                                        Sabtu · default siklus 2 hari
                                    </option>
                                    <option value="MINGGU">
                                        Minggu · default siklus 3 hari
                                    </option>
                                </select>
                            </label>
                            <label className="frs-field-label">
                                Panjang Siklus (Opsional)
                                <Input
                                    type="number"
                                    min="1"
                                    max="31"
                                    placeholder="Default otomatis"
                                    value={cycleDays}
                                    onChange={(e) =>
                                        setCycleDays(e.target.value)
                                    }
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                            </label>
                            <div className="flex items-end">
                                <Button
                                    type="submit"
                                    disabled={busy}
                                    className="h-10 w-full rounded-xl bg-[#1f5a37] px-5 text-xs font-semibold text-white hover:bg-[#17462a]"
                                >
                                    <Plus className="size-4" />
                                    Tambah Jadwal
                                </Button>
                            </div>
                        </form>

                        <div className="mt-2 divide-y divide-[#edf1ec]">
                            {schedules.map((sc) => (
                                <div
                                    key={sc.schedule_id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                                >
                                    <div>
                                        <p className="font-semibold text-[#17241b]">
                                            {sc.hari_pembelian}
                                        </p>
                                        <p className="text-xs text-[#647569]">
                                            Siklus {sc.panjang_siklus_hari} hari
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                sc.aktif
                                                    ? 'bg-[#e8f4e7] text-[#1f5a37]'
                                                    : 'bg-muted text-muted-foreground'
                                            }`}
                                        >
                                            {sc.aktif ? 'Aktif' : 'Nonaktif'}
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={busy}
                                            onClick={() =>
                                                void toggleScheduleActive(sc)
                                            }
                                            className="h-8 rounded-lg border-[#dce4da] text-xs"
                                        >
                                            {sc.aktif
                                                ? 'Nonaktifkan'
                                                : 'Aktifkan'}
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            disabled={busy}
                                            aria-label={`Hapus jadwal ${sc.hari_pembelian}`}
                                            onClick={() =>
                                                void deleteSchedule(sc)
                                            }
                                            className="h-8 rounded-lg px-2 text-xs text-[#c93b2b] hover:bg-[#fdeceb]"
                                        >
                                            <Trash2 className="size-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                            {schedules.length === 0 && (
                                <EmptyState
                                    compact
                                    title="Belum ada jadwal tinjau pembelian"
                                    description="Tambahkan hari tinjau pembelian melalui formulir di atas agar siklus pengadaan bahan baku berjalan teratur."
                                />
                            )}
                        </div>
                    </section>
                )}

                {/* ====================================================== */}
                {/* TAB 3: TRANSAKSI PEMBELIAN                             */}
                {/* ====================================================== */}
                {activeTab === 'purchases' && (
                    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.85fr)]">
                        <div className="frs-panel overflow-hidden">
                            <div className="border-b border-[#edf1ec] px-5 py-4">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Riwayat Transaksi Pembelian
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Catatan pengadaan bahan baku dari pemasok
                                </p>
                            </div>
                            <div className="divide-y divide-[#edf1ec]">
                                {purchases.map((p) => (
                                    <div
                                        key={p.purchase_id}
                                        className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm"
                                    >
                                        <div>
                                            <p className="font-bold text-[#17241b]">
                                                {p.nama_supplier}
                                            </p>
                                            <p className="text-xs text-[#647569]">
                                                {p.purchase_id} ·{' '}
                                                {formatIdDate(
                                                    p.tanggal_pembelian,
                                                )}
                                            </p>
                                        </div>
                                        <span className="font-bold text-[#1f5a37]">
                                            {formatRupiah(p.harga_total ?? 0)}
                                        </span>
                                    </div>
                                ))}
                                {purchases.length === 0 && (
                                    <EmptyState
                                        title="Belum ada transaksi pembelian tercatat"
                                        description={
                                            isPurchasingStaff
                                                ? 'Catat pembelian aktual ke supplier menggunakan formulir di samping setelah purchase plan disetujui Manager.'
                                                : 'Riwayat transaksi pembelian akan muncul di sini setelah Purchasing Staff mencatat pembelian aktual.'
                                        }
                                    />
                                )}
                            </div>
                        </div>

                        {isPurchasingStaff && (
                            <form
                                onSubmit={createPurchase}
                                className="frs-panel h-fit space-y-4 p-5"
                            >
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        Catat Pembelian Baru
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        Hubungkan ke supplier dan purchase plan
                                        yang telah disetujui
                                    </p>
                                </div>
                                <label className="frs-field-label">
                                    Supplier
                                    <select
                                        required
                                        className="frs-select"
                                        value={supplierId}
                                        onChange={(e) =>
                                            setSupplierId(e.target.value)
                                        }
                                    >
                                        <option value="">Pilih supplier</option>
                                        {suppliers.map((item) => (
                                            <option
                                                key={item.supplier_id}
                                                value={item.supplier_id}
                                            >
                                                {item.nama_supplier}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="frs-field-label">
                                    Bahan Baku
                                    <select
                                        required
                                        className="frs-select"
                                        value={ingredientId}
                                        onChange={(e) =>
                                            setIngredientId(e.target.value)
                                        }
                                    >
                                        <option value="">Pilih bahan</option>
                                        {ingredients.map((item) => (
                                            <option
                                                key={item.ingredient_id}
                                                value={item.ingredient_id}
                                            >
                                                {item.nama_bahan} ({item.satuan}
                                                )
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="frs-field-label">
                                        Jumlah
                                        <Input
                                            id="purchase-quantity"
                                            name="jumlah"
                                            required
                                            min="0.0001"
                                            step="any"
                                            type="number"
                                            value={quantity}
                                            onChange={(e) =>
                                                setQuantity(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <label className="frs-field-label">
                                        Harga Satuan (Rp)
                                        <Input
                                            min="0"
                                            step="100"
                                            type="number"
                                            value={unitPrice}
                                            onChange={(e) =>
                                                setUnitPrice(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                </div>
                                <label className="frs-field-label">
                                    Purchase Plan Disetujui (Wajib)
                                    <select
                                        required
                                        className="frs-select"
                                        value={planId}
                                        onChange={(e) =>
                                            setPlanId(e.target.value)
                                        }
                                    >
                                        <option value="">
                                            Pilih purchase plan disetujui
                                        </option>
                                        {plans
                                            .filter(
                                                (p) => p.status === 'DISETUJUI',
                                            )
                                            .map((p) => (
                                                <option key={p.id} value={p.id}>
                                                    Purchase Plan #{p.id}
                                                </option>
                                            ))}
                                    </select>
                                    {plans.filter(
                                        (p) => p.status === 'DISETUJUI',
                                    ).length === 0 && (
                                        <span className="text-[11px] font-normal text-[#b45309]">
                                            Belum ada Purchase Plan berstatus
                                            DISETUJUI. Tunggu persetujuan
                                            Manager terlebih dahulu.
                                        </span>
                                    )}
                                </label>
                                <Button
                                    type="submit"
                                    disabled={
                                        busy ||
                                        !suppliers.length ||
                                        !ingredients.length ||
                                        !planId
                                    }
                                    className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                                >
                                    Simpan Pembelian
                                </Button>
                            </form>
                        )}
                    </section>
                )}

                {/* ====================================================== */}
                {/* TAB 4: SUPPLIER & JADWAL SIKLUS                        */}
                {/* ====================================================== */}
                {activeTab === 'suppliers' && isPurchasingStaff && (
                    <section className="grid gap-5 xl:grid-cols-2">
                        <div className="frs-panel p-5">
                            <div className="mb-4 flex items-center gap-2.5">
                                <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                    <Truck className="size-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        Daftar Supplier
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        Lead time pengiriman bahan baku
                                    </p>
                                </div>
                            </div>

                            {isPurchasingStaff && (
                                <form
                                    onSubmit={createSupplier}
                                    className="grid gap-3 border-b border-[#edf1ec] pb-5 sm:grid-cols-2"
                                >
                                    <label className="frs-field-label">
                                        Nama Supplier
                                        <Input
                                            required
                                            value={supplierName}
                                            onChange={(e) =>
                                                setSupplierName(e.target.value)
                                            }
                                            placeholder="PT Sumber Pangan"
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <label className="frs-field-label">
                                        Lead Time (hari)
                                        <Input
                                            required
                                            min="0"
                                            type="number"
                                            value={leadTime}
                                            onChange={(e) =>
                                                setLeadTime(e.target.value)
                                            }
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <label className="frs-field-label sm:col-span-2">
                                        Kontak
                                        <Input
                                            value={contact}
                                            onChange={(e) =>
                                                setContact(e.target.value)
                                            }
                                            placeholder="Telepon atau email supplier"
                                            className="h-10 rounded-xl border-[#dce4da]"
                                        />
                                    </label>
                                    <Button
                                        type="submit"
                                        disabled={busy}
                                        className="h-10 rounded-xl bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a] sm:col-span-2"
                                    >
                                        Tambah Supplier
                                    </Button>
                                </form>
                            )}

                            <div className="mt-2 divide-y divide-[#edf1ec]">
                                {suppliers.map((s) => (
                                    <div
                                        key={s.supplier_id}
                                        className="flex items-center justify-between gap-3 py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#17241b]">
                                                {s.nama_supplier}
                                            </p>
                                            <p className="text-xs text-[#647569]">
                                                {s.supplier_id}
                                                {s.kontak
                                                    ? ` · ${s.kontak}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-[#edf3eb] px-3 py-1 text-xs font-semibold text-[#235838]">
                                            {s.lama_pengiriman} hari
                                        </span>
                                    </div>
                                ))}
                                {suppliers.length === 0 && (
                                    <EmptyState
                                        compact
                                        title="Belum ada supplier terdaftar"
                                        description="Tambahkan data supplier beserta lama pengiriman dan kontaknya melalui formulir di atas agar dapat dipilih saat mencatat pembelian."
                                    />
                                )}
                            </div>
                        </div>

                        <div className="frs-panel p-5">
                            <div className="mb-4 flex items-center gap-2.5">
                                <span className="flex size-9 items-center justify-center rounded-xl bg-[#eef3ec] text-[#1f5a37]">
                                    <CalendarDays className="size-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        Jadwal Tinjau Pembelian
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        Siklus evaluasi stok FRS (Senin –
                                        Minggu)
                                    </p>
                                </div>
                            </div>

                            <div className="mt-2 divide-y divide-[#edf1ec]">
                                {schedules.map((sc) => (
                                    <div
                                        key={sc.schedule_id}
                                        className="flex items-center justify-between py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#17241b]">
                                                {sc.hari_pembelian}
                                            </p>
                                            <p className="text-xs text-[#647569]">
                                                Siklus {sc.panjang_siklus_hari}{' '}
                                                hari
                                            </p>
                                        </div>
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                sc.aktif
                                                    ? 'bg-[#e8f4e7] text-[#1f5a37]'
                                                    : 'bg-muted text-muted-foreground'
                                            }`}
                                        >
                                            {sc.aktif ? 'Aktif' : 'Nonaktif'}
                                        </span>
                                    </div>
                                ))}
                                {schedules.length === 0 && (
                                    <EmptyState
                                        compact
                                        title="Belum ada jadwal tinjau pembelian"
                                        description={
                                            canManage
                                                ? 'Atur hari tinjau pembelian melalui formulir di atas agar siklus pengadaan bahan baku berjalan teratur.'
                                                : 'Jadwal tinjau pembelian belum diatur oleh Manager. Jadwal siklus pengadaan akan tampil di sini setelah dikonfigurasi.'
                                        }
                                    />
                                )}
                            </div>
                        </div>
                    </section>
                )}
            </div>
        </>
    );
}

PurchasingPage.layout = {
    breadcrumbs: [{ title: 'Purchase Plan', href: '/purchasing' }],
};
