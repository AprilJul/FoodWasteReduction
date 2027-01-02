import { Head, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Boxes,
    CalendarClock,
    PackagePlus,
    Plus,
    Save,
    Trash2,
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
    daysUntil,
    formatIdDate,
    formatIdNumber,
    getIngredientVisual,
} from '@/lib/frs-media';

type Ingredient = {
    ingredient_id: string;
    nama_bahan: string;
    satuan: string;
    umur_simpan_hari: number;
    faktor_susut: string;
};

type Batch = {
    batch_id: string;
    ingredient_id: string;
    nama_bahan: string;
    jumlah_stok: string;
    satuan: string;
    tanggal_masuk: string;
    tanggal_kedaluwarsa: string;
};

type WasteRecord = {
    waste_id: string;
    ingredient_id: string;
    nama_bahan: string;
    satuan: string;
    tanggal: string;
    jumlah_terbuang: string;
    alasan: string;
};

type PageData<T> = { data: T[] };

const WASTE_REASONS = [
    'Kedaluwarsa',
    'Rusak / Busuk',
    'Sisa Produksi',
    'Over-portioning',
    'Gagal Masak / Tumpah',
    'Lainnya',
];

function normalizeQuantityToKg(
    quantity: number | string,
    unit?: string | null,
): number {
    const value = Number(quantity);
    if (!Number.isFinite(value)) {
        return 0;
    }

    const normalizedUnit = (unit ?? '').trim().toLowerCase();
    if (
        normalizedUnit === 'g' ||
        normalizedUnit === 'gr' ||
        normalizedUnit === 'gram' ||
        normalizedUnit === 'ml'
    ) {
        return value / 1000;
    }
    if (normalizedUnit === 'mg') {
        return value / 1_000_000;
    }
    if (normalizedUnit === 'ons') {
        return value / 10;
    }

    return value;
}

export default function InventoryPage() {
    const page = usePage();
    const { auth } = page.props;
    const isManager = auth.user.role === 'MANAGER';
    const canRecordBatch = auth.user.role === 'PURCHASING_STAFF';
    const canRecordWaste = auth.user.role === 'KITCHEN_STAFF';

    const urlTab = useMemo(() => {
        const search = page.url.split('?')[1] ?? '';
        return new URLSearchParams(search).get('tab') ?? '';
    }, [page.url]);

    const [activeTab, setActiveTab] = useState<'stock' | 'waste' | 'master'>(
        () => {
            if (urlTab === 'waste' && canRecordWaste) return 'waste';
            if (urlTab === 'master' && isManager) return 'master';
            if (isManager && urlTab !== 'stock') return 'master';
            return 'stock';
        },
    );

    useEffect(() => {
        if (urlTab === 'waste' && canRecordWaste) setActiveTab('waste');
        else if (urlTab === 'master' && isManager) setActiveTab('master');
        else if (isManager && urlTab !== 'stock') setActiveTab('master');
        else setActiveTab('stock');
    }, [urlTab, canRecordWaste, isManager]);

    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [batches, setBatches] = useState<Batch[]>([]);
    const [wasteRecords, setWasteRecords] = useState<WasteRecord[]>([]);
    const [inventoryFilter, setInventoryFilter] = useState<
        'all' | 'low_stock' | 'expiring' | 'waste'
    >('all');

    const [editingIngredientId, setEditingIngredientId] = useState<
        string | null
    >(null);
    const [name, setName] = useState('');
    const [unit, setUnit] = useState('kg');
    const [shelfLife, setShelfLife] = useState('7');
    const [shrink, setShrink] = useState('0');

    const [newBatchId, setNewBatchId] = useState(() => newFrsId('IBT'));
    const [ingredientId, setIngredientId] = useState('');
    const [stock, setStock] = useState('');
    const [expiry, setExpiry] = useState('');

    const [batchId, setBatchId] = useState('');
    const [wasteQuantity, setWasteQuantity] = useState('');
    const [wasteReason, setWasteReason] = useState('');
    const [customReason, setCustomReason] = useState('');

    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const [ingredientResponse, batchResponse, wasteResponse] =
                await Promise.all([
                    frsApi<PageData<Ingredient>>('/api/ingredients'),
                    frsApi<PageData<Batch>>('/api/inventory-batches'),
                    frsApi<PageData<WasteRecord>>('/api/waste-records'),
                ]);

            setIngredients(ingredientResponse.data);
            setBatches(batchResponse.data);
            setWasteRecords(wasteResponse.data);
            if (!ingredientId && ingredientResponse.data.length) {
                setIngredientId(ingredientResponse.data[0].ingredient_id);
            }
            if (!batchId && batchResponse.data.length) {
                setBatchId(batchResponse.data[0].batch_id);
            }
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [batchId, ingredientId]);

    useEffect(() => {
        void load();
    }, [load]);

    const lowStockBatches = useMemo(
        () =>
            batches.filter(
                (batch) =>
                    Number(batch.jumlah_stok) > 0 &&
                    Number(batch.jumlah_stok) <= 5,
            ),
        [batches],
    );

    const expiringBatches = useMemo(
        () =>
            batches.filter((batch) => {
                const days = daysUntil(batch.tanggal_kedaluwarsa);
                return Number(batch.jumlah_stok) > 0 && days >= 0 && days <= 7;
            }),
        [batches],
    );

    const lowStockCount = lowStockBatches.length;
    const expiringCount = expiringBatches.length;

    const displayedBatches = useMemo(() => {
        if (inventoryFilter === 'low_stock') return lowStockBatches;
        if (inventoryFilter === 'expiring') return expiringBatches;
        return batches;
    }, [batches, expiringBatches, inventoryFilter, lowStockBatches]);

    const totalWasteKg = useMemo(() => {
        const sum = wasteRecords.reduce(
            (acc, row) =>
                acc + normalizeQuantityToKg(row.jumlah_terbuang, row.satuan),
            0,
        );

        return Math.round(sum * 10_000) / 10_000;
    }, [wasteRecords]);

    function selectInventoryCard(
        filter: 'all' | 'low_stock' | 'expiring' | 'waste',
    ) {
        setActiveTab('stock');
        setInventoryFilter(filter);
    }

    function startEditIngredient(ingredient: Ingredient) {
        setEditingIngredientId(ingredient.ingredient_id);
        setName(ingredient.nama_bahan);
        setUnit(ingredient.satuan);
        setShelfLife(String(ingredient.umur_simpan_hari));
        setShrink(String(Number(ingredient.faktor_susut)));
        setError('');
        setMessage('');
    }

    function cancelEditIngredient() {
        setEditingIngredientId(null);
        setName('');
        setUnit('kg');
        setShelfLife('7');
        setShrink('0');
    }

    async function saveIngredient(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            if (editingIngredientId) {
                await frsApi(`/api/ingredients/${editingIngredientId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                        nama_bahan: name,
                        satuan: unit,
                        umur_simpan_hari: Number(shelfLife),
                        faktor_susut: Number(shrink),
                    }),
                });
                cancelEditIngredient();
                setMessage('Master bahan baku berhasil diperbarui.');
            } else {
                await frsApi('/api/ingredients', {
                    method: 'POST',
                    body: JSON.stringify({
                        ingredient_id: newFrsId('ING', false),
                        nama_bahan: name,
                        satuan: unit,
                        umur_simpan_hari: Number(shelfLife),
                        faktor_susut: Number(shrink),
                    }),
                });
                setName('');
                setMessage('Master bahan baku berhasil ditambahkan.');
            }
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function deleteIngredient(ing: Ingredient) {
        if (
            !window.confirm(
                `Hapus bahan baku "${ing.nama_bahan}" (${ing.ingredient_id})?`,
            )
        ) {
            return;
        }
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi(`/api/ingredients/${ing.ingredient_id}`, {
                method: 'DELETE',
            });
            if (editingIngredientId === ing.ingredient_id) {
                cancelEditIngredient();
            }
            setMessage(`Bahan baku ${ing.nama_bahan} berhasil dihapus.`);
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function createBatch(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            const today = new Date().toISOString().slice(0, 10);
            await frsApi('/api/inventory-batches', {
                method: 'POST',
                body: JSON.stringify({
                    batch_id: newBatchId.trim(),
                    ingredient_id: ingredientId,
                    jumlah_stok: Number(stock),
                    tanggal_masuk: today,
                    tanggal_kedaluwarsa: expiry,
                }),
            });
            setNewBatchId(newFrsId('IBT'));
            setStock('');
            setExpiry('');
            setMessage('Penerimaan barang dan batch masuk berhasil dicatat.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function recordWaste(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const finalReason =
            wasteReason === 'Lainnya' ? customReason.trim() : wasteReason;
        if (!finalReason) return;

        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi('/api/waste-records', {
                method: 'POST',
                body: JSON.stringify({
                    waste_id: newFrsId('WST'),
                    batch_id: batchId,
                    tanggal: new Date().toISOString().slice(0, 10),
                    jumlah_terbuang: Number(wasteQuantity),
                    alasan: finalReason,
                }),
            });
            setWasteQuantity('');
            setWasteReason('');
            setCustomReason('');
            setMessage(
                'Pencatatan food waste tersimpan & stok batch berkurang.',
            );
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <Head
                title={
                    activeTab === 'waste'
                        ? 'Pencatatan Food Waste'
                        : activeTab === 'master'
                          ? 'Master Bahan Baku'
                          : 'Inventori Bahan'
                }
            />
            <div className="frs-page space-y-6 p-5 md:p-7">
                <PageHeading
                    title={
                        activeTab === 'waste'
                            ? 'Pencatatan Food Waste'
                            : activeTab === 'master'
                              ? 'Master Bahan Baku'
                              : 'Inventori Bahan'
                    }
                    description="Manajemen stok bahan per batch FEFO, pemantauan kedaluwarsa, dan pencatatan food waste"
                    action={
                        <div className="inline-flex rounded-xl border border-[#dce4da] bg-white p-1 shadow-2xs">
                            <button
                                type="button"
                                onClick={() => setActiveTab('stock')}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                    activeTab === 'stock'
                                        ? 'bg-[#1f5a37] text-white'
                                        : 'text-[#4d5e53] hover:text-[#17241b]'
                                }`}
                            >
                                <Boxes className="size-3.5" />
                                Inventori Bahan
                            </button>
                            {canRecordWaste && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('waste')}
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                        activeTab === 'waste'
                                            ? 'bg-[#1f5a37] text-white'
                                            : 'text-[#4d5e53] hover:text-[#17241b]'
                                    }`}
                                >
                                    <Trash2 className="size-3.5" />
                                    Pencatatan Waste
                                </button>
                            )}
                            {isManager && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('master')}
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                        activeTab === 'master'
                                            ? 'bg-[#1f5a37] text-white'
                                            : 'text-[#4d5e53] hover:text-[#17241b]'
                                    }`}
                                >
                                    <Plus className="size-3.5" />
                                    Master Bahan
                                </button>
                            )}
                        </div>
                    }
                />

                <Notice message={message} />
                <Notice message={error} tone="error" />

                {/* 4 Interactive KPI Filter Cards */}
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        icon={Boxes}
                        tone="bg-[#e8f3e7] text-[#1f5a37]"
                        label="Total Bahan Tersedia"
                        value={`${ingredients.length} item`}
                        active={
                            activeTab === 'stock' && inventoryFilter === 'all'
                        }
                        onClick={() => selectInventoryCard('all')}
                    />
                    <StatCard
                        icon={AlertTriangle}
                        tone="bg-[#fef3e2] text-[#d97706]"
                        label="Batch Menipis"
                        value={`${lowStockCount} batch`}
                        active={
                            activeTab === 'stock' &&
                            inventoryFilter === 'low_stock'
                        }
                        onClick={() => selectInventoryCard('low_stock')}
                    />
                    <StatCard
                        icon={CalendarClock}
                        tone="bg-[#fdeceb] text-[#dc2626]"
                        label="Hampir Kedaluwarsa"
                        value={`${expiringCount} batch`}
                        active={
                            activeTab === 'stock' &&
                            inventoryFilter === 'expiring'
                        }
                        onClick={() => selectInventoryCard('expiring')}
                    />
                    <StatCard
                        icon={Trash2}
                        tone="bg-[#e8f3e7] text-[#1f5a37]"
                        label="Total Food Waste Tercatat"
                        value={`${formatIdNumber(totalWasteKg)} kg`}
                        active={
                            activeTab === 'stock' && inventoryFilter === 'waste'
                        }
                        onClick={() => selectInventoryCard('waste')}
                    />
                </section>

                {/* ====================================================== */}
                {/* TAB 1: INVENTORI BAHAN & BATCH FEFO                    */}
                {/* ====================================================== */}
                {activeTab === 'stock' && (
                    <section
                        className={
                            canRecordBatch
                                ? 'grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.75fr)]'
                                : 'grid gap-6'
                        }
                    >
                        <div className="frs-panel overflow-hidden">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ec] px-5 py-4">
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        {inventoryFilter === 'low_stock'
                                            ? `Batch Menipis (${displayedBatches.length})`
                                            : inventoryFilter === 'expiring'
                                              ? `Batch Hampir Kedaluwarsa (${displayedBatches.length})`
                                              : inventoryFilter === 'waste'
                                                ? `Detail Riwayat Food Waste (${wasteRecords.length})`
                                                : `Batch Persediaan · Urutan FEFO (${displayedBatches.length})`}
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        {inventoryFilter === 'low_stock'
                                            ? 'Menampilkan batch dengan sisa stok ≤ 5 sesuai batas minimum sistem'
                                            : inventoryFilter === 'expiring'
                                              ? 'Menampilkan batch aktif yang akan kedaluwarsa dalam 7 hari ke depan'
                                              : inventoryFilter === 'waste'
                                                ? 'Riwayat seluruh pencatatan bahan baku terbuang beserta tanggal dan alasannya'
                                                : 'Batch yang paling cepat kedaluwarsa tampil paling atas untuk diprioritaskan'}
                                    </p>
                                </div>
                                {inventoryFilter !== 'all' && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setInventoryFilter('all')
                                        }
                                        className="h-8 rounded-lg border-[#dce4da] text-xs font-semibold text-[#1f5a37] hover:bg-[#ebf3e9]"
                                    >
                                        Tampilkan Semua Batch
                                    </Button>
                                )}
                            </div>

                            {inventoryFilter === 'waste' ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[600px] text-left text-sm">
                                        <thead className="bg-[#f7f9f6] text-xs font-semibold text-[#5d6e63]">
                                            <tr>
                                                <th className="px-5 py-3">
                                                    Bahan Baku
                                                </th>
                                                <th className="px-4 py-3">
                                                    Tanggal
                                                </th>
                                                <th className="px-4 py-3">
                                                    Alasan
                                                </th>
                                                <th className="px-5 py-3 text-right">
                                                    Jumlah Terbuang
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#edf1ec]">
                                            {wasteRecords.map((row) => {
                                                const visual =
                                                    getIngredientVisual(
                                                        row.nama_bahan,
                                                    );
                                                return (
                                                    <tr
                                                        key={row.waste_id}
                                                        className="hover:bg-[#fafcfa]"
                                                    >
                                                        <td className="px-5 py-3.5">
                                                            <div className="flex items-center gap-3">
                                                                <span
                                                                    className={`flex size-8 items-center justify-center rounded-lg text-base ${visual.bg}`}
                                                                >
                                                                    {
                                                                        visual.emoji
                                                                    }
                                                                </span>
                                                                <div>
                                                                    <p className="font-semibold text-[#17241b]">
                                                                        {
                                                                            row.nama_bahan
                                                                        }
                                                                    </p>
                                                                    <p className="text-[11px] text-[#78887d]">
                                                                        {
                                                                            row.waste_id
                                                                        }
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-xs text-[#647569]">
                                                            {formatIdDate(
                                                                row.tanggal,
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3.5 text-xs text-[#35463b]">
                                                            {row.alasan}
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right font-bold text-[#c93b2b]">
                                                            -
                                                            {formatIdNumber(
                                                                row.jumlah_terbuang,
                                                            )}{' '}
                                                            {row.satuan}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {wasteRecords.length === 0 && (
                                                <tr>
                                                    <td colSpan={4}>
                                                        <EmptyState
                                                            icon={Trash2}
                                                            title="Belum ada riwayat food waste tercatat"
                                                            description="Pencatatan bahan terbuang dari dapur akan tampil secara otomatis di tabel ini."
                                                        />
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[660px] text-left text-sm">
                                        <thead className="bg-[#f7f9f6] text-xs font-semibold text-[#5d6e63]">
                                            <tr>
                                                <th className="px-5 py-3">
                                                    Bahan Baku
                                                </th>
                                                <th className="px-4 py-3">
                                                    Sisa
                                                </th>
                                                <th className="px-4 py-3">
                                                    Masuk
                                                </th>
                                                <th className="px-4 py-3">
                                                    Kedaluwarsa
                                                </th>
                                                <th className="px-5 py-3 text-right">
                                                    Status
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#edf1ec]">
                                            {displayedBatches.map((batch) => {
                                                const days = daysUntil(
                                                    batch.tanggal_kedaluwarsa,
                                                );
                                                const expired = days < 0;
                                                const nearExpiry =
                                                    !expired && days <= 3;
                                                const visual =
                                                    getIngredientVisual(
                                                        batch.nama_bahan,
                                                    );

                                                return (
                                                    <tr
                                                        key={batch.batch_id}
                                                        className="hover:bg-[#fafcfa]"
                                                    >
                                                        <td className="px-5 py-3.5">
                                                            <div className="flex items-center gap-3">
                                                                <span
                                                                    className={`flex size-8 items-center justify-center rounded-lg text-base ${visual.bg}`}
                                                                >
                                                                    {
                                                                        visual.emoji
                                                                    }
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
                                                        <td className="px-4 py-3.5 font-semibold text-[#17241b]">
                                                            {formatIdNumber(
                                                                batch.jumlah_stok,
                                                            )}{' '}
                                                            {batch.satuan}
                                                        </td>
                                                        <td className="px-4 py-3.5 text-xs text-[#647569]">
                                                            {formatIdDate(
                                                                batch.tanggal_masuk,
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                                            <span className="font-medium text-[#243429]">
                                                                {formatIdDate(
                                                                    batch.tanggal_kedaluwarsa,
                                                                )}
                                                            </span>{' '}
                                                            {!expired &&
                                                                days <= 7 && (
                                                                    <span
                                                                        className={`text-xs font-semibold ${
                                                                            nearExpiry
                                                                                ? 'text-[#dc2626]'
                                                                                : 'text-[#d97706]'
                                                                        }`}
                                                                    >
                                                                        ({days}{' '}
                                                                        hari)
                                                                    </span>
                                                                )}
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right">
                                                            <span
                                                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                                    expired
                                                                        ? 'bg-[#fdeceb] text-[#c93b2b]'
                                                                        : nearExpiry
                                                                          ? 'bg-[#fef3e2] text-[#b45309]'
                                                                          : 'bg-[#e8f4e7] text-[#1f5a37]'
                                                                }`}
                                                            >
                                                                {expired
                                                                    ? 'Kedaluwarsa'
                                                                    : nearExpiry
                                                                      ? 'Segera Pakai'
                                                                      : 'Layak Pakai'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {displayedBatches.length === 0 && (
                                                <tr>
                                                    <td colSpan={5}>
                                                        <EmptyState
                                                            icon={Boxes}
                                                            title={
                                                                inventoryFilter ===
                                                                'all'
                                                                    ? 'Belum ada batch persediaan tercatat'
                                                                    : 'Tidak ada batch pada kategori ini'
                                                            }
                                                            description={
                                                                inventoryFilter ===
                                                                'all'
                                                                    ? canRecordBatch
                                                                        ? 'Gunakan formulir Catat Batch Masuk di samping untuk menambahkan stok bahan baku beserta tanggal kedaluwarsanya.'
                                                                        : 'Stok bahan baku per batch akan tampil di sini setelah staf terkait mencatat penerimaan barang.'
                                                                    : 'Saat ini tidak ada batch bahan baku yang memenuhi kriteria filter yang dipilih.'
                                                            }
                                                        />
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {canRecordBatch && (
                            <form
                                onSubmit={createBatch}
                                className="frs-panel h-fit space-y-4 p-5"
                            >
                                <div className="flex items-center gap-2.5">
                                    <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                        <PackagePlus className="size-4" />
                                    </span>
                                    <div>
                                        <h2 className="text-base font-bold text-[#17241b]">
                                            Penerimaan Barang (Batch Masuk)
                                        </h2>
                                        <p className="text-xs text-[#647569]">
                                            Wajib menetapkan nomor batch dan
                                            tanggal kadaluwarsa
                                        </p>
                                    </div>
                                </div>

                                <label className="frs-field-label">
                                    Nomor Batch (Wajib)
                                    <Input
                                        required
                                        pattern="^IBT\d{13}$"
                                        title="Format: IBT diikuti 13 digit angka"
                                        value={newBatchId}
                                        onChange={(e) =>
                                            setNewBatchId(e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#dce4da] font-mono text-xs"
                                    />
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
                                <label className="frs-field-label">
                                    Jumlah Diterima (Wajib)
                                    <Input
                                        required
                                        min="0.01"
                                        step="0.01"
                                        type="number"
                                        placeholder="0,0"
                                        value={stock}
                                        onChange={(e) =>
                                            setStock(e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#dce4da]"
                                    />
                                </label>
                                <label className="frs-field-label">
                                    Tanggal Kedaluwarsa
                                    <Input
                                        required
                                        type="date"
                                        min={new Date()
                                            .toISOString()
                                            .slice(0, 10)}
                                        value={expiry}
                                        onChange={(e) =>
                                            setExpiry(e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#dce4da]"
                                    />
                                </label>
                                <Button
                                    type="submit"
                                    disabled={busy || !ingredients.length}
                                    className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                                >
                                    Simpan Batch Masuk
                                </Button>
                            </form>
                        )}
                    </section>
                )}

                {/* ====================================================== */}
                {/* TAB 2: PENCATATAN FOOD WASTE (Panel 6 style)           */}
                {/* ====================================================== */}
                {activeTab === 'waste' && canRecordWaste && (
                    <section className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.85fr)]">
                        <div className="frs-panel overflow-hidden">
                            <div className="border-b border-[#edf1ec] px-5 py-4">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Riwayat Pencatatan Food Waste
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Rekap bahan yang terbuang beserta alasannya
                                </p>
                            </div>
                            <div className="divide-y divide-[#edf1ec]">
                                {wasteRecords.map((item) => {
                                    const visual = getIngredientVisual(
                                        item.nama_bahan,
                                    );
                                    return (
                                        <div
                                            key={item.waste_id}
                                            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                                        >
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`flex size-9 items-center justify-center rounded-xl text-base ${visual.bg}`}
                                                >
                                                    {visual.emoji}
                                                </span>
                                                <div>
                                                    <p className="font-semibold text-[#17241b]">
                                                        {item.nama_bahan}
                                                    </p>
                                                    <p className="text-xs text-[#647569]">
                                                        {formatIdDate(
                                                            item.tanggal,
                                                        )}{' '}
                                                        · {item.alasan}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="rounded-full bg-[#fdeceb] px-3 py-1 text-xs font-bold text-[#c93b2b]">
                                                -
                                                {formatIdNumber(
                                                    item.jumlah_terbuang,
                                                )}{' '}
                                                {item.satuan}
                                            </span>
                                        </div>
                                    );
                                })}
                                {wasteRecords.length === 0 && (
                                    <EmptyState
                                        icon={Trash2}
                                        title="Belum ada pencatatan food waste"
                                        description="Catat bahan baku yang rusak, basi, atau kedaluwarsa melalui formulir Pencatatan Food Waste di samping agar stok batch dan laporan tetap akurat."
                                    />
                                )}
                            </div>
                        </div>

                        <form
                            onSubmit={recordWaste}
                            className="frs-panel h-fit space-y-4 p-5"
                        >
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Pencatatan Food Waste
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Jumlah waste akan langsung mengurangi stok
                                    batch terkait
                                </p>
                            </div>

                            <label className="frs-field-label">
                                Menu / Bahan (Batch)
                                <select
                                    required
                                    className="frs-select"
                                    value={batchId}
                                    onChange={(e) => setBatchId(e.target.value)}
                                >
                                    <option value="">Pilih batch bahan</option>
                                    {batches.map((b) => (
                                        <option
                                            key={b.batch_id}
                                            value={b.batch_id}
                                        >
                                            {b.nama_bahan} ·{' '}
                                            {formatIdNumber(b.jumlah_stok)}{' '}
                                            {b.satuan} · exp{' '}
                                            {formatIdDate(
                                                b.tanggal_kedaluwarsa,
                                            )}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                                <label className="frs-field-label">
                                    Jumlah (kg / satuan)
                                    <Input
                                        id="waste-quantity"
                                        name="jumlah_terbuang"
                                        required
                                        min="0.0001"
                                        step="any"
                                        type="number"
                                        placeholder="0,0"
                                        value={wasteQuantity}
                                        onChange={(e) =>
                                            setWasteQuantity(e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#dce4da]"
                                    />
                                </label>
                                <label className="frs-field-label">
                                    Alasan
                                    <select
                                        required
                                        className="frs-select"
                                        value={wasteReason}
                                        onChange={(e) =>
                                            setWasteReason(e.target.value)
                                        }
                                    >
                                        <option value="">Pilih alasan</option>
                                        {WASTE_REASONS.map((r) => (
                                            <option key={r} value={r}>
                                                {r}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            {wasteReason === 'Lainnya' && (
                                <label className="frs-field-label">
                                    Detail Alasan
                                    <Input
                                        required
                                        maxLength={255}
                                        value={customReason}
                                        onChange={(e) =>
                                            setCustomReason(e.target.value)
                                        }
                                        placeholder="Tuliskan alasan detail..."
                                        className="h-10 rounded-xl border-[#dce4da]"
                                    />
                                </label>
                            )}

                            <Button
                                type="submit"
                                disabled={busy || !batches.length}
                                className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                            >
                                <Save className="size-4" />
                                Simpan Pencatatan
                            </Button>
                        </form>
                    </section>
                )}

                {/* ====================================================== */}
                {/* TAB 3: MASTER BAHAN BAKU (MANAGER)                     */}
                {/* ====================================================== */}
                {activeTab === 'master' && isManager && (
                    <section className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(310px,0.75fr)]">
                        <div className="frs-panel overflow-hidden">
                            <div className="border-b border-[#edf1ec] px-5 py-4">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Daftar Master Bahan Baku
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    {ingredients.length} bahan baku terdaftar
                                </p>
                            </div>
                            <div className="divide-y divide-[#edf1ec]">
                                {ingredients.map((ing) => {
                                    const visual = getIngredientVisual(
                                        ing.nama_bahan,
                                    );
                                    return (
                                        <div
                                            key={ing.ingredient_id}
                                            className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm"
                                        >
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`flex size-9 items-center justify-center rounded-xl text-base ${visual.bg}`}
                                                >
                                                    {visual.emoji}
                                                </span>
                                                <div>
                                                    <p className="font-semibold text-[#17241b]">
                                                        {ing.nama_bahan}
                                                    </p>
                                                    <p className="text-xs text-[#647569]">
                                                        {ing.ingredient_id} ·
                                                        Satuan {ing.satuan} ·
                                                        Susut{' '}
                                                        {Number(
                                                            ing.faktor_susut,
                                                        ) * 100}
                                                        %
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="rounded-full bg-[#edf3eb] px-3 py-1 text-xs font-semibold text-[#235838]">
                                                    Umur simpan{' '}
                                                    {ing.umur_simpan_hari} hari
                                                </span>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        startEditIngredient(ing)
                                                    }
                                                    className="h-8 rounded-lg border-[#dce4da] px-3 text-xs font-semibold text-[#1f5a37] hover:bg-[#edf3eb]"
                                                >
                                                    Ubah
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        void deleteIngredient(
                                                            ing,
                                                        )
                                                    }
                                                    className="h-8 rounded-lg border-[#f3d4d1] px-2.5 text-xs font-semibold text-[#c93b2b] hover:bg-[#fdeceb]"
                                                >
                                                    Hapus
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <form
                            onSubmit={saveIngredient}
                            className="frs-panel h-fit space-y-4 p-5"
                        >
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    {editingIngredientId
                                        ? `Ubah Bahan Baku (${editingIngredientId})`
                                        : 'Tambah Bahan Baku'}
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    {editingIngredientId
                                        ? 'Perbarui detail master bahan baku yang dipilih'
                                        : 'ID ING dibuat otomatis oleh sistem'}
                                </p>
                            </div>
                            <label className="frs-field-label">
                                Nama Bahan
                                <Input
                                    id="master-ingredient-name"
                                    name="nama_bahan"
                                    required
                                    maxLength={100}
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Contoh: Daging Ayam"
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="frs-field-label">
                                    Satuan
                                    <Input
                                        id="master-ingredient-unit"
                                        name="satuan"
                                        required
                                        value={unit}
                                        onChange={(e) =>
                                            setUnit(e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#dce4da]"
                                    />
                                </label>
                                <label className="frs-field-label">
                                    Umur Simpan (hari)
                                    <Input
                                        id="master-ingredient-shelf-life"
                                        name="umur_simpan_hari"
                                        required
                                        min="1"
                                        type="number"
                                        value={shelfLife}
                                        onChange={(e) =>
                                            setShelfLife(e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#dce4da]"
                                    />
                                </label>
                            </div>
                            <label className="frs-field-label">
                                Faktor Susut (0.00 – 1.00)
                                <Input
                                    id="master-ingredient-shrink"
                                    name="faktor_susut"
                                    required
                                    min="0"
                                    step="0.01"
                                    type="number"
                                    value={shrink}
                                    onChange={(e) => setShrink(e.target.value)}
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                            </label>
                            <div className="flex gap-2">
                                {editingIngredientId && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={cancelEditIngredient}
                                        className="h-11 rounded-xl border-[#dce4da] px-4 text-sm font-semibold text-[#4d5e53]"
                                    >
                                        Batal
                                    </Button>
                                )}
                                <Button
                                    type="submit"
                                    disabled={busy}
                                    className="h-11 flex-1 rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                                >
                                    {editingIngredientId
                                        ? 'Simpan Perubahan'
                                        : 'Simpan Bahan Baku'}
                                </Button>
                            </div>
                        </form>
                    </section>
                )}
            </div>
        </>
    );
}

function StatCard({
    icon: Icon,
    tone,
    label,
    value,
    active = false,
    onClick,
}: {
    icon: typeof Boxes;
    tone: string;
    label: string;
    value: string;
    active?: boolean;
    onClick?: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`frs-kpi-card flex w-full cursor-pointer items-center gap-4 text-left transition hover:-translate-y-0.5 ${
                active
                    ? 'border-[#1f5a37] bg-[#f6fbf5] ring-2 ring-[#1f5a37]/20'
                    : 'hover:border-[#bdd4b9]'
            }`}
        >
            <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${tone}`}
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
        </button>
    );
}

InventoryPage.layout = {
    breadcrumbs: [{ title: 'Inventori Bahan', href: '/inventory' }],
};
