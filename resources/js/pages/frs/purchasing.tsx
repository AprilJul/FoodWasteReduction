import { Head, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Check, ClipboardCheck, Truck } from 'lucide-react';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';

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
    jumlah_disarankan: string;
    tanggal_evaluasi: string;
};
type Plan = {
    id: number;
    status: string;
    tanggal_evaluasi: string;
    periode_mulai: string;
    periode_selesai: string;
    tanggal_beli_disarankan: string | null;
};
type Schedule = {
    schedule_id: number;
    hari_pembelian: string;
    panjang_siklus_hari: number;
    aktif: boolean;
};
type PageData<T> = { data: T[] };

export default function PurchasingPage() {
    const { auth } = usePage().props;
    const canPurchase =
        auth.user.role === 'PURCHASING_STAFF' || auth.user.role === 'MANAGER';
    const canManage = auth.user.role === 'MANAGER';
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [recommendations, setRecommendations] = useState<Recommendation[]>(
        [],
    );
    const [plans, setPlans] = useState<Plan[]>([]);
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [supplierName, setSupplierName] = useState('');
    const [leadTime, setLeadTime] = useState('1');
    const [contact, setContact] = useState('');
    const [day, setDay] = useState('MINGGU');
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
            ] = await Promise.all([
                frsApi<PageData<Supplier>>('/api/suppliers'),
                frsApi<PageData<Ingredient>>('/api/ingredients'),
                frsApi<PageData<Recommendation>>('/api/recommendations'),
                frsApi<PageData<Plan>>('/api/purchase-plans'),
                frsApi<Schedule[]>('/api/purchase-schedules'),
            ]);
            setSuppliers(supplierResponse.data);
            setIngredients(ingredientResponse.data);
            setRecommendations(recommendationResponse.data);
            setPlans(planResponse.data);
            setSchedules(scheduleResponse);
            if (!supplierId && supplierResponse.data.length)
                setSupplierId(supplierResponse.data[0].supplier_id);
            if (!ingredientId && ingredientResponse.data.length)
                setIngredientId(ingredientResponse.data[0].ingredient_id);
            if (!planId && planResponse.data.length)
                setPlanId(
                    String(
                        planResponse.data.find(
                            (plan) => plan.status === 'DISETUJUI',
                        )?.id ?? '',
                    ),
                );
            if (!recIngredientId && ingredientResponse.data.length)
                setRecIngredientId(ingredientResponse.data[0].ingredient_id);
            if (!recScheduleId && scheduleResponse.length) {
                const schedule = scheduleResponse.find((item) => item.aktif);
                if (schedule) setRecScheduleId(String(schedule.schedule_id));
            }
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [ingredientId, planId, recIngredientId, recScheduleId, supplierId]);

    useEffect(() => {
        void load();
    }, [load]);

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
            setMessage('Supplier berhasil ditambahkan.');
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
            await frsApi('/api/purchase-schedules', {
                method: 'POST',
                body: JSON.stringify({ hari_pembelian: day, aktif: true }),
            });
            setMessage('Jadwal tinjau berhasil ditambahkan.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function createPlan(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        const today = new Date().toISOString().slice(0, 10);
        try {
            await frsApi('/api/purchase-plans', {
                method: 'POST',
                body: JSON.stringify({
                    tanggal_evaluasi: today,
                    periode_mulai: today,
                    periode_selesai: today,
                    recommendation_ids: selectedRecommendations,
                }),
            });
            setSelectedRecommendations([]);
            setMessage('Purchase plan dikirim untuk persetujuan manager.');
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
            setMessage(
                'Hasil evaluasi tersimpan. Target stok dihitung dari kebutuhan siklus + safety stock.',
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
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
                              tanggal_beli:
                                  plan.tanggal_beli_disarankan ||
                                  new Date().toISOString().slice(0, 10),
                          }
                        : { alasan: 'Ditolak melalui panel pembelian.' },
                ),
            });
            setMessage(
                action === 'approve'
                    ? 'Purchase plan disetujui.'
                    : 'Purchase plan ditolak.',
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    async function createPurchase(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi('/api/purchases', {
                method: 'POST',
                body: JSON.stringify({
                    purchase_id: newFrsId('PUR'),
                    supplier_id: supplierId,
                    purchase_plan_id: planId ? Number(planId) : null,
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
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    function selectRecommendation(id: string) {
        setSelectedRecommendations((current) =>
            current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id],
        );
    }

    return (
        <>
            <Head title="Pengadaan dan pembelian" />
            <main className="space-y-7 p-4 md:p-8">
                <PageHeading
                    eyebrow="PENGADAAN"
                    title="Pembelian"
                    description="Kelola pemasok, jadwal tinjau, persetujuan rencana pembelian, dan transaksi pengadaan."
                />
                <Notice message={message} />
                <Notice message={error} tone="error" />
                <section className="grid gap-5 xl:grid-cols-2">
                    <div className="rounded-2xl border bg-card p-5">
                        <div className="mb-4 flex items-center gap-2">
                            <Truck className="size-5 text-emerald-700" />
                            <div>
                                <h2 className="font-semibold">Pemasok</h2>
                                <p className="text-sm text-muted-foreground">
                                    Waktu pengiriman membantu perencanaan bahan.
                                </p>
                            </div>
                        </div>
                        {canPurchase && (
                            <form
                                onSubmit={createSupplier}
                                className="grid gap-3 sm:grid-cols-2"
                            >
                                <label className="space-y-1.5 text-sm font-medium">
                                    Nama supplier
                                    <Input
                                        required
                                        value={supplierName}
                                        onChange={(event) =>
                                            setSupplierName(event.target.value)
                                        }
                                    />
                                </label>
                                <label className="space-y-1.5 text-sm font-medium">
                                    Lead time (hari)
                                    <Input
                                        required
                                        min="0"
                                        type="number"
                                        value={leadTime}
                                        onChange={(event) =>
                                            setLeadTime(event.target.value)
                                        }
                                    />
                                </label>
                                <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                                    Kontak
                                    <Input
                                        value={contact}
                                        onChange={(event) =>
                                            setContact(event.target.value)
                                        }
                                        placeholder="Telepon atau email"
                                    />
                                </label>
                                <Button
                                    disabled={busy}
                                    className="sm:col-span-2"
                                >
                                    Tambah pemasok
                                </Button>
                            </form>
                        )}
                        <div className="mt-5 divide-y border-t">
                            {suppliers.map((supplier) => (
                                <div
                                    key={supplier.supplier_id}
                                    className="flex justify-between gap-3 py-3 text-sm"
                                >
                                    <span className="font-medium">
                                        {supplier.nama_supplier}
                                        <small className="ml-2 text-muted-foreground">
                                            {supplier.supplier_id}
                                        </small>
                                    </span>
                                    <span className="text-muted-foreground">
                                        {supplier.lama_pengiriman} hari
                                    </span>
                                </div>
                            ))}
                            {suppliers.length === 0 && (
                                <p className="py-4 text-sm text-muted-foreground">
                                    Belum ada supplier.
                                </p>
                            )}
                        </div>
                    </div>
                    {canManage && (
                        <form
                            onSubmit={createSchedule}
                            className="rounded-2xl border bg-card p-5"
                        >
                            <div className="mb-4 flex items-center gap-2">
                                <CalendarDays className="size-5 text-sky-700" />
                                <div>
                                    <h2 className="font-semibold">
                                        Jadwal pembelian
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        Siklus mengikuti jadwal review FRS.
                                    </p>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <select
                                    className="h-10 flex-1 rounded-md border bg-background px-3 text-sm"
                                    value={day}
                                    onChange={(event) =>
                                        setDay(event.target.value)
                                    }
                                >
                                    <option value="MINGGU">
                                        Minggu · siklus 3 hari
                                    </option>
                                    <option value="RABU">
                                        Rabu · siklus 2 hari
                                    </option>
                                    <option value="JUMAT">
                                        Jumat · siklus 2 hari
                                    </option>
                                </select>
                                <Button disabled={busy}>Tambah jadwal</Button>
                            </div>
                            <div className="mt-5 divide-y border-t">
                                {schedules.map((schedule) => (
                                    <div
                                        key={schedule.schedule_id}
                                        className="flex justify-between py-3 text-sm"
                                    >
                                        <span>
                                            {schedule.hari_pembelian}
                                            <small className="ml-2 text-muted-foreground">
                                                {schedule.schedule_id}
                                            </small>
                                        </span>
                                        <span className="text-muted-foreground">
                                            {schedule.panjang_siklus_hari} hari
                                            ·{' '}
                                            {schedule.aktif
                                                ? 'Aktif'
                                                : 'Nonaktif'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </form>
                    )}
                </section>
                <section className="grid gap-5 xl:grid-cols-2">
                    {canPurchase && (
                        <form
                            onSubmit={createRecommendation}
                            className="rounded-2xl border bg-card p-5"
                        >
                            <div className="mb-4">
                                <h2 className="font-semibold">
                                    Catat hasil evaluasi
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Masukkan hasil perhitungan pembelian; target
                                    stok dihitung otomatis.
                                </p>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="space-y-1.5 text-sm font-medium">
                                    Bahan
                                    <select
                                        required
                                        className="h-10 w-full rounded-md border bg-background px-3"
                                        value={recIngredientId}
                                        onChange={(event) =>
                                            setRecIngredientId(
                                                event.target.value,
                                            )
                                        }
                                    >
                                        <option value="">Pilih bahan</option>
                                        {ingredients.map((item) => (
                                            <option
                                                key={item.ingredient_id}
                                                value={item.ingredient_id}
                                            >
                                                {item.nama_bahan}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="space-y-1.5 text-sm font-medium">
                                    Jadwal
                                    <select
                                        required
                                        className="h-10 w-full rounded-md border bg-background px-3"
                                        value={recScheduleId}
                                        onChange={(event) =>
                                            setRecScheduleId(event.target.value)
                                        }
                                    >
                                        <option value="">
                                            Pilih jadwal aktif
                                        </option>
                                        {schedules
                                            .filter(
                                                (schedule) => schedule.aktif,
                                            )
                                            .map((item) => (
                                                <option
                                                    key={item.schedule_id}
                                                    value={item.schedule_id}
                                                >
                                                    {item.hari_pembelian} ·{' '}
                                                    {item.panjang_siklus_hari}{' '}
                                                    hari
                                                </option>
                                            ))}
                                    </select>
                                </label>
                                <label className="space-y-1.5 text-sm font-medium">
                                    Kebutuhan siklus
                                    <Input
                                        required
                                        min="0"
                                        step="0.0001"
                                        type="number"
                                        value={cycleDemand}
                                        onChange={(event) =>
                                            setCycleDemand(event.target.value)
                                        }
                                    />
                                </label>
                                <label className="space-y-1.5 text-sm font-medium">
                                    Safety stock
                                    <Input
                                        required
                                        min="0"
                                        step="0.0001"
                                        type="number"
                                        value={safetyStock}
                                        onChange={(event) =>
                                            setSafetyStock(event.target.value)
                                        }
                                    />
                                </label>
                                <label className="space-y-1.5 text-sm font-medium">
                                    Stok layak pakai
                                    <Input
                                        required
                                        min="0"
                                        step="0.0001"
                                        type="number"
                                        value={usableStock}
                                        onChange={(event) =>
                                            setUsableStock(event.target.value)
                                        }
                                    />
                                </label>
                                <label className="space-y-1.5 text-sm font-medium">
                                    Jumlah disarankan
                                    <Input
                                        required
                                        min="0"
                                        step="0.0001"
                                        type="number"
                                        value={recommendedQuantity}
                                        onChange={(event) =>
                                            setRecommendedQuantity(
                                                event.target.value,
                                            )
                                        }
                                    />
                                </label>
                                <Button
                                    className="sm:col-span-2"
                                    disabled={
                                        busy ||
                                        !ingredients.length ||
                                        !schedules.some(
                                            (schedule) => schedule.aktif,
                                        )
                                    }
                                >
                                    Simpan hasil evaluasi
                                </Button>
                            </div>
                        </form>
                    )}
                    {canPurchase && (
                        <form
                            onSubmit={createPlan}
                            className="overflow-hidden rounded-2xl border bg-card"
                        >
                            <div className="flex items-center gap-2 border-b p-5">
                                <ClipboardCheck className="size-5 text-emerald-700" />
                                <div>
                                    <h2 className="font-semibold">
                                        Ajukan purchase plan
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        Pilih rekomendasi yang belum terikat ke
                                        rencana lain.
                                    </p>
                                </div>
                            </div>
                            <div className="max-h-72 divide-y overflow-y-auto">
                                {recommendations.map((item) => (
                                    <label
                                        key={item.recommendation_id}
                                        className="flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-muted/30"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedRecommendations.includes(
                                                item.recommendation_id,
                                            )}
                                            onChange={() =>
                                                selectRecommendation(
                                                    item.recommendation_id,
                                                )
                                            }
                                            className="size-4 accent-emerald-700"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block font-medium">
                                                {item.nama_bahan}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                Evaluasi {item.tanggal_evaluasi}{' '}
                                                · {item.jumlah_disarankan}{' '}
                                                {item.satuan}
                                            </span>
                                        </span>
                                    </label>
                                ))}
                                {recommendations.length === 0 && (
                                    <p className="p-6 text-sm text-muted-foreground">
                                        Tidak ada rekomendasi lepas. Buat
                                        rekomendasi dari hasil evaluasi stok
                                        terlebih dahulu.
                                    </p>
                                )}
                            </div>
                            <div className="border-t p-5">
                                <Button
                                    disabled={
                                        busy ||
                                        selectedRecommendations.length === 0
                                    }
                                >
                                    <ClipboardCheck className="size-4" />
                                    Kirim untuk persetujuan
                                </Button>
                            </div>
                        </form>
                    )}
                    <div className="overflow-hidden rounded-2xl border bg-card">
                        <div className="border-b p-5">
                            <h2 className="font-semibold">Purchase plan</h2>
                            <p className="text-sm text-muted-foreground">
                                Manager menyetujui atau menolak rencana
                                pembelian.
                            </p>
                        </div>
                        <div className="divide-y">
                            {plans.map((plan) => (
                                <div
                                    key={plan.id}
                                    className="flex flex-wrap items-center justify-between gap-3 p-5"
                                >
                                    <div>
                                        <p className="font-medium">
                                            Rencana #{plan.id}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            Evaluasi {plan.tanggal_evaluasi} ·
                                            periode {plan.periode_mulai}–
                                            {plan.periode_selesai}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                                            {plan.status}
                                        </span>
                                        {canManage &&
                                            plan.status === 'MENUNGGU' && (
                                                <>
                                                    <Button
                                                        size="sm"
                                                        onClick={() =>
                                                            void decide(
                                                                plan,
                                                                'approve',
                                                            )
                                                        }
                                                    >
                                                        <Check className="size-4" />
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
                                                    >
                                                        Tolak
                                                    </Button>
                                                </>
                                            )}
                                    </div>
                                </div>
                            ))}
                            {plans.length === 0 && (
                                <p className="p-6 text-sm text-muted-foreground">
                                    Belum ada purchase plan.
                                </p>
                            )}
                        </div>
                    </div>
                </section>
                {canPurchase && (
                    <form
                        onSubmit={createPurchase}
                        className="rounded-2xl border bg-card p-5"
                    >
                        <div className="mb-5">
                            <h2 className="font-semibold">Catat pembelian</h2>
                            <p className="text-sm text-muted-foreground">
                                Catat satu item bahan pada transaksi ini.
                            </p>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                            <label className="space-y-1.5 text-sm font-medium">
                                Supplier
                                <select
                                    required
                                    className="h-10 w-full rounded-md border bg-background px-3"
                                    value={supplierId}
                                    onChange={(event) =>
                                        setSupplierId(event.target.value)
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
                            <label className="space-y-1.5 text-sm font-medium">
                                Bahan
                                <select
                                    required
                                    className="h-10 w-full rounded-md border bg-background px-3"
                                    value={ingredientId}
                                    onChange={(event) =>
                                        setIngredientId(event.target.value)
                                    }
                                >
                                    <option value="">Pilih bahan</option>
                                    {ingredients.map((item) => (
                                        <option
                                            key={item.ingredient_id}
                                            value={item.ingredient_id}
                                        >
                                            {item.nama_bahan} ({item.satuan})
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="space-y-1.5 text-sm font-medium">
                                Jumlah
                                <Input
                                    required
                                    min="0.0001"
                                    step="0.0001"
                                    type="number"
                                    value={quantity}
                                    onChange={(event) =>
                                        setQuantity(event.target.value)
                                    }
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-medium">
                                Harga satuan (Rp)
                                <Input
                                    min="0"
                                    step="1"
                                    type="number"
                                    value={unitPrice}
                                    onChange={(event) =>
                                        setUnitPrice(event.target.value)
                                    }
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-medium md:col-span-2">
                                Purchase plan
                                <select
                                    className="h-10 w-full rounded-md border bg-background px-3"
                                    value={planId}
                                    onChange={(event) =>
                                        setPlanId(event.target.value)
                                    }
                                >
                                    <option value="">
                                        Tanpa purchase plan
                                    </option>
                                    {plans
                                        .filter(
                                            (plan) =>
                                                plan.status === 'DISETUJUI',
                                        )
                                        .map((plan) => (
                                            <option
                                                key={plan.id}
                                                value={plan.id}
                                            >
                                                Rencana #{plan.id}
                                            </option>
                                        ))}
                                </select>
                            </label>
                            <Button
                                className="self-end md:col-span-2"
                                disabled={
                                    busy ||
                                    !suppliers.length ||
                                    !ingredients.length
                                }
                            >
                                Simpan pembelian
                            </Button>
                        </div>
                    </form>
                )}
            </main>
        </>
    );
}

PurchasingPage.layout = {
    breadcrumbs: [{ title: 'Pembelian', href: '/purchasing' }],
};
