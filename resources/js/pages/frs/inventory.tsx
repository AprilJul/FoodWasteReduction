import { Head, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Boxes, CalendarClock, Leaf, PackagePlus } from 'lucide-react';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';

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
type PageData<T> = { data: T[] };

const niceDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
        dateStyle: 'medium',
    });

export default function InventoryPage() {
    const { auth } = usePage().props;
    const isManager = auth.user.role === 'MANAGER';
    const canRecordBatch = [
        'KITCHEN_STAFF',
        'PURCHASING_STAFF',
        'MANAGER',
    ].includes(auth.user.role ?? 'KASIR');
    const canRecordWaste = auth.user.role === 'KITCHEN_STAFF' || isManager;
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [batches, setBatches] = useState<Batch[]>([]);
    const [name, setName] = useState('');
    const [unit, setUnit] = useState('kg');
    const [shelfLife, setShelfLife] = useState('7');
    const [shrink, setShrink] = useState('0');
    const [ingredientId, setIngredientId] = useState('');
    const [stock, setStock] = useState('');
    const [expiry, setExpiry] = useState('');
    const [batchId, setBatchId] = useState('');
    const [wasteQuantity, setWasteQuantity] = useState('');
    const [wasteReason, setWasteReason] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const [ingredientResponse, batchResponse] = await Promise.all([
                frsApi<PageData<Ingredient>>('/api/ingredients'),
                frsApi<PageData<Batch>>('/api/inventory-batches'),
            ]);
            setIngredients(ingredientResponse.data);
            setBatches(batchResponse.data);
            if (!ingredientId && ingredientResponse.data.length)
                setIngredientId(ingredientResponse.data[0].ingredient_id);
            if (!batchId && batchResponse.data.length)
                setBatchId(batchResponse.data[0].batch_id);
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [batchId, ingredientId]);

    useEffect(() => {
        void load();
    }, [load]);

    async function createIngredient(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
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
            setMessage('Bahan baku berhasil ditambahkan.');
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
                    batch_id: newFrsId('IBT'),
                    ingredient_id: ingredientId,
                    jumlah_stok: Number(stock),
                    tanggal_masuk: today,
                    tanggal_kedaluwarsa: expiry,
                }),
            });
            setStock('');
            setExpiry('');
            setMessage('Batch persediaan berhasil dicatat.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function recordWaste(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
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
                    alasan: wasteReason,
                }),
            });
            setWasteQuantity('');
            setWasteReason('');
            setMessage('Food waste dicatat dan stok batch diperbarui.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <Head title="Persediaan dan food waste" />
            <main className="space-y-7 p-4 md:p-8">
                <PageHeading
                    eyebrow="STOK RESTORAN"
                    title="Persediaan"
                    description="Kelola master bahan, batch dengan tanggal kedaluwarsa, dan catat food waste."
                />
                <Notice message={message} />
                <Notice message={error} tone="error" />
                <section className="grid gap-4 sm:grid-cols-3">
                    <Metric
                        icon={Boxes}
                        label="Jenis bahan"
                        value={ingredients.length.toString()}
                    />
                    <Metric
                        icon={PackagePlus}
                        label="Batch tercatat"
                        value={batches.length.toString()}
                    />
                    <Metric
                        icon={CalendarClock}
                        label="Segera kedaluwarsa"
                        value={batches
                            .filter((batch) => {
                                const days =
                                    (new Date(
                                        `${batch.tanggal_kedaluwarsa}T00:00:00`,
                                    ).getTime() -
                                        Date.now()) /
                                    86_400_000;
                                return days >= 0 && days <= 7;
                            })
                            .length.toString()}
                    />
                </section>
                <section className="grid gap-5 xl:grid-cols-3">
                    {isManager && (
                        <form
                            onSubmit={createIngredient}
                            className="rounded-2xl border bg-card p-5"
                        >
                            <h2 className="mb-1 font-semibold">Tambah bahan</h2>
                            <p className="mb-5 text-sm text-muted-foreground">
                                ID ING dibuat otomatis.
                            </p>
                            <label className="mb-3 block space-y-1.5 text-sm font-medium">
                                Nama bahan
                                <Input
                                    required
                                    maxLength={100}
                                    value={name}
                                    onChange={(event) =>
                                        setName(event.target.value)
                                    }
                                    placeholder="Tomat"
                                />
                            </label>
                            <div className="mb-3 grid grid-cols-2 gap-3">
                                <label className="space-y-1.5 text-sm font-medium">
                                    Satuan
                                    <Input
                                        required
                                        value={unit}
                                        onChange={(event) =>
                                            setUnit(event.target.value)
                                        }
                                    />
                                </label>
                                <label className="space-y-1.5 text-sm font-medium">
                                    Umur simpan (hari)
                                    <Input
                                        required
                                        min="1"
                                        type="number"
                                        value={shelfLife}
                                        onChange={(event) =>
                                            setShelfLife(event.target.value)
                                        }
                                    />
                                </label>
                            </div>
                            <label className="mb-5 block space-y-1.5 text-sm font-medium">
                                Faktor susut
                                <Input
                                    required
                                    min="0"
                                    step="0.01"
                                    type="number"
                                    value={shrink}
                                    onChange={(event) =>
                                        setShrink(event.target.value)
                                    }
                                />
                            </label>
                            <Button disabled={busy} className="w-full">
                                Simpan bahan
                            </Button>
                        </form>
                    )}
                    {canRecordBatch && (
                        <form
                            onSubmit={createBatch}
                            className="rounded-2xl border bg-card p-5"
                        >
                            <h2 className="mb-1 font-semibold">
                                Catat batch masuk
                            </h2>
                            <p className="mb-5 text-sm text-muted-foreground">
                                Stok disimpan per tanggal kedaluwarsa.
                            </p>
                            <label className="mb-3 block space-y-1.5 text-sm font-medium">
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
                            <label className="mb-3 block space-y-1.5 text-sm font-medium">
                                Jumlah stok
                                <Input
                                    required
                                    min="0"
                                    step="0.0001"
                                    type="number"
                                    value={stock}
                                    onChange={(event) =>
                                        setStock(event.target.value)
                                    }
                                />
                            </label>
                            <label className="mb-5 block space-y-1.5 text-sm font-medium">
                                Tanggal kedaluwarsa
                                <Input
                                    required
                                    type="date"
                                    min={new Date().toISOString().slice(0, 10)}
                                    value={expiry}
                                    onChange={(event) =>
                                        setExpiry(event.target.value)
                                    }
                                />
                            </label>
                            <Button
                                disabled={busy || !ingredients.length}
                                className="w-full"
                            >
                                Simpan batch
                            </Button>
                        </form>
                    )}
                    {canRecordWaste && (
                        <form
                            onSubmit={recordWaste}
                            className="rounded-2xl border bg-card p-5"
                        >
                            <div className="mb-1 flex items-center gap-2">
                                <Leaf className="size-4 text-rose-700" />
                                <h2 className="font-semibold">
                                    Catat food waste
                                </h2>
                            </div>
                            <p className="mb-5 text-sm text-muted-foreground">
                                Jumlah waste langsung dikurangi dari batch.
                            </p>
                            <label className="mb-3 block space-y-1.5 text-sm font-medium">
                                Batch
                                <select
                                    required
                                    className="h-10 w-full rounded-md border bg-background px-3"
                                    value={batchId}
                                    onChange={(event) =>
                                        setBatchId(event.target.value)
                                    }
                                >
                                    <option value="">Pilih batch</option>
                                    {batches.map((batch) => (
                                        <option
                                            key={batch.batch_id}
                                            value={batch.batch_id}
                                        >
                                            {batch.nama_bahan} ·{' '}
                                            {batch.jumlah_stok} {batch.satuan} ·
                                            exp{' '}
                                            {niceDate(
                                                batch.tanggal_kedaluwarsa,
                                            )}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="mb-3 block space-y-1.5 text-sm font-medium">
                                Jumlah terbuang
                                <Input
                                    required
                                    min="0.0001"
                                    step="0.0001"
                                    type="number"
                                    value={wasteQuantity}
                                    onChange={(event) =>
                                        setWasteQuantity(event.target.value)
                                    }
                                />
                            </label>
                            <label className="mb-5 block space-y-1.5 text-sm font-medium">
                                Alasan
                                <Input
                                    required
                                    maxLength={255}
                                    value={wasteReason}
                                    onChange={(event) =>
                                        setWasteReason(event.target.value)
                                    }
                                    placeholder="Kedaluwarsa"
                                />
                            </label>
                            <Button
                                disabled={busy || !batches.length}
                                variant="outline"
                                className="w-full"
                            >
                                Catat waste
                            </Button>
                        </form>
                    )}
                </section>
                <section className="overflow-hidden rounded-2xl border bg-card">
                    <div className="border-b p-5">
                        <h2 className="font-semibold">Batch persediaan</h2>
                        <p className="text-sm text-muted-foreground">
                            Urutan batch ditampilkan berdasarkan tanggal
                            kedaluwarsa.
                        </p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[680px] text-left text-sm">
                            <thead className="bg-muted/40 text-xs tracking-wide text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-5 py-3 font-medium">
                                        Bahan
                                    </th>
                                    <th className="px-5 py-3 font-medium">
                                        Batch
                                    </th>
                                    <th className="px-5 py-3 font-medium">
                                        Stok
                                    </th>
                                    <th className="px-5 py-3 font-medium">
                                        Masuk
                                    </th>
                                    <th className="px-5 py-3 font-medium">
                                        Kedaluwarsa
                                    </th>
                                    <th className="px-5 py-3 font-medium">
                                        Status
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {batches.map((batch) => {
                                    const expired =
                                        batch.tanggal_kedaluwarsa <
                                        new Date().toISOString().slice(0, 10);
                                    return (
                                        <tr key={batch.batch_id}>
                                            <td className="px-5 py-3 font-medium">
                                                {batch.nama_bahan}
                                            </td>
                                            <td className="px-5 py-3 text-muted-foreground">
                                                {batch.batch_id}
                                            </td>
                                            <td className="px-5 py-3">
                                                {batch.jumlah_stok}{' '}
                                                {batch.satuan}
                                            </td>
                                            <td className="px-5 py-3">
                                                {niceDate(batch.tanggal_masuk)}
                                            </td>
                                            <td className="px-5 py-3">
                                                {niceDate(
                                                    batch.tanggal_kedaluwarsa,
                                                )}
                                            </td>
                                            <td className="px-5 py-3">
                                                <span
                                                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${expired ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800'}`}
                                                >
                                                    {expired
                                                        ? 'Kedaluwarsa'
                                                        : 'Layak pakai'}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {batches.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="p-8 text-center text-muted-foreground"
                                        >
                                            Belum ada batch persediaan.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </>
    );
}

function Metric({
    icon: Icon,
    label,
    value,
}: {
    icon: typeof Boxes;
    label: string;
    value: string;
}) {
    return (
        <div className="rounded-2xl border bg-card p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Icon className="size-4" />
                {label}
            </div>
            <p className="mt-3 text-2xl font-semibold">{value}</p>
        </div>
    );
}

InventoryPage.layout = {
    breadcrumbs: [{ title: 'Persediaan', href: '/inventory' }],
};
