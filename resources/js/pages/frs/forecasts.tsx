import { Head } from '@inertiajs/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CircleHelp, FlaskConical, LineChart } from 'lucide-react';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';

type Menu = { menu_id: string; nama_menu: string; status_aktif: boolean };
type PageData<T> = { data: T[] };
type Prediction = {
    prediction_id: string;
    menu_id: string;
    tanggal_prediksi: string;
    level_permintaan: number;
    indeks_hari: number;
    prediksi_porsi: number;
};
type Requirement = {
    ingredient_id: string;
    nama_bahan: string;
    jumlah: number;
    satuan: string;
};
type PredictionResponse = {
    prediction: Prediction;
    ingredient_requirements: Requirement[];
};

export default function ForecastsPage() {
    const [menus, setMenus] = useState<Menu[]>([]);
    const [menuId, setMenuId] = useState('');
    const [targetDate, setTargetDate] = useState(
        new Date().toISOString().slice(0, 10),
    );
    const [alpha, setAlpha] = useState('0.3');
    const [actual, setActual] = useState('');
    const [result, setResult] = useState<PredictionResponse | null>(null);
    const [mape, setMape] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const response = await frsApi<PageData<Menu>>('/api/menus');
            const active = response.data.filter((menu) => menu.status_aktif);
            setMenus(active);
            if (!menuId && active.length) setMenuId(active[0].menu_id);
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [menuId]);

    useEffect(() => {
        void load();
    }, [load]);

    async function runForecast(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        setMape(null);
        try {
            const response = await frsApi<PredictionResponse>(
                `/api/menus/${menuId}/predictions`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        prediction_id: newFrsId('MPR'),
                        tanggal: targetDate,
                        alpha: Number(alpha),
                    }),
                },
            );
            setResult(response);
            setMessage(
                'Prediksi berhasil dihitung dari histori penjualan 56 hari.',
            );
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function calculateMape(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!result) return;
        setError('');
        setMessage('');
        try {
            const response = await frsApi<{ mape: number }>(
                `/api/predictions/${result.prediction.prediction_id}/mape`,
                {
                    method: 'POST',
                    body: JSON.stringify({ penjualan_aktual: Number(actual) }),
                },
            );
            setMape(response.mape);
            setMessage('Nilai MAPE berhasil dihitung.');
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    return (
        <>
            <Head title="Prediksi kebutuhan" />
            <main className="space-y-7 p-4 md:p-8">
                <PageHeading
                    eyebrow="PERENCANAAN BAHAN"
                    title="Prediksi kebutuhan"
                    description="Hitung proyeksi porsi per menu dan konversikan hasilnya menjadi kebutuhan bahan resep."
                />
                <Notice message={message} />
                <Notice message={error} tone="error" />
                <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(280px,.7fr)]">
                    <form
                        onSubmit={runForecast}
                        className="rounded-2xl border bg-card p-5 md:p-6"
                    >
                        <div className="mb-5 flex items-center gap-3">
                            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-800">
                                <LineChart className="size-5" />
                            </span>
                            <div>
                                <h2 className="font-semibold">
                                    Jalankan prediksi
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Menggunakan penjualan berstatus selesai.
                                </p>
                            </div>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-3">
                            <label className="space-y-1.5 text-sm font-medium sm:col-span-3">
                                Menu
                                <select
                                    required
                                    className="h-10 w-full rounded-md border bg-background px-3"
                                    value={menuId}
                                    onChange={(event) =>
                                        setMenuId(event.target.value)
                                    }
                                >
                                    <option value="">Pilih menu</option>
                                    {menus.map((menu) => (
                                        <option
                                            key={menu.menu_id}
                                            value={menu.menu_id}
                                        >
                                            {menu.nama_menu}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="space-y-1.5 text-sm font-medium">
                                Tanggal target
                                <Input
                                    required
                                    type="date"
                                    min={new Date().toISOString().slice(0, 10)}
                                    value={targetDate}
                                    onChange={(event) =>
                                        setTargetDate(event.target.value)
                                    }
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-medium">
                                Alpha (0–1)
                                <Input
                                    required
                                    min="0.01"
                                    max="1"
                                    step="0.01"
                                    type="number"
                                    value={alpha}
                                    onChange={(event) =>
                                        setAlpha(event.target.value)
                                    }
                                />
                            </label>
                            <div className="flex items-end">
                                <Button
                                    className="w-full"
                                    disabled={busy || !menuId}
                                >
                                    <FlaskConical className="size-4" />
                                    {busy ? 'Menghitung...' : 'Jalankan'}
                                </Button>
                            </div>
                        </div>
                        <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
                            <CircleHelp className="size-4 shrink-0" />
                            Prediksi memakai exponential smoothing dan indeks
                            hari berdasarkan rata-rata penjualan hari yang sama
                            dalam 56 hari terakhir.
                        </p>
                    </form>
                    <div className="rounded-2xl border bg-card p-5 md:p-6">
                        <h2 className="font-semibold">Nilai prediksi</h2>
                        {result ? (
                            <>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {result.prediction.tanggal_prediksi} ·{' '}
                                    {result.prediction.prediction_id}
                                </p>
                                <p className="mt-5 text-4xl font-semibold">
                                    {Number(
                                        result.prediction.prediksi_porsi,
                                    ).toLocaleString('id-ID', {
                                        maximumFractionDigits: 1,
                                    })}
                                    <span className="ml-2 text-base font-normal text-muted-foreground">
                                        porsi
                                    </span>
                                </p>
                                <div className="mt-5 grid grid-cols-2 gap-3">
                                    <div className="rounded-xl bg-muted/50 p-3">
                                        <p className="text-xs text-muted-foreground">
                                            Level smoothing
                                        </p>
                                        <p className="mt-1 font-semibold">
                                            {Number(
                                                result.prediction
                                                    .level_permintaan,
                                            ).toFixed(2)}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-muted/50 p-3">
                                        <p className="text-xs text-muted-foreground">
                                            Indeks hari
                                        </p>
                                        <p className="mt-1 font-semibold">
                                            {Number(
                                                result.prediction.indeks_hari,
                                            ).toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <p className="mt-5 text-sm text-muted-foreground">
                                Jalankan prediksi untuk menampilkan hasilnya.
                            </p>
                        )}
                    </div>
                </section>
                {result && (
                    <section className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,.7fr)]">
                        <div className="overflow-hidden rounded-2xl border bg-card">
                            <div className="border-b p-5">
                                <h2 className="font-semibold">
                                    Kebutuhan bahan
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Takaran resep dikalikan prediksi porsi dan
                                    faktor susut.
                                </p>
                            </div>
                            <div className="divide-y">
                                {result.ingredient_requirements.map((item) => (
                                    <div
                                        key={item.ingredient_id}
                                        className="flex justify-between px-5 py-3 text-sm"
                                    >
                                        <span>{item.nama_bahan}</span>
                                        <span className="font-semibold">
                                            {item.jumlah.toLocaleString(
                                                'id-ID',
                                                { maximumFractionDigits: 3 },
                                            )}{' '}
                                            {item.satuan}
                                        </span>
                                    </div>
                                ))}
                                {result.ingredient_requirements.length ===
                                    0 && (
                                    <p className="p-5 text-sm text-muted-foreground">
                                        Menu ini belum memiliki resep bahan.
                                    </p>
                                )}
                            </div>
                        </div>
                        <form
                            onSubmit={calculateMape}
                            className="h-fit rounded-2xl border bg-card p-5"
                        >
                            <h2 className="font-semibold">
                                Evaluasi prediksi (MAPE)
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Masukkan penjualan aktual pada tanggal target.
                            </p>
                            <label className="my-4 block space-y-1.5 text-sm font-medium">
                                Porsi aktual
                                <Input
                                    required
                                    min="1"
                                    step="1"
                                    type="number"
                                    value={actual}
                                    onChange={(event) =>
                                        setActual(event.target.value)
                                    }
                                />
                            </label>
                            <Button variant="outline" className="w-full">
                                Hitung MAPE
                            </Button>
                            {mape !== null && (
                                <p className="mt-4 text-center text-2xl font-semibold">
                                    {mape.toFixed(2)}%
                                </p>
                            )}
                        </form>
                    </section>
                )}
            </main>
        </>
    );
}

ForecastsPage.layout = {
    breadcrumbs: [{ title: 'Prediksi', href: '/forecasts' }],
};
