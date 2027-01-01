import { Head } from '@inertiajs/react';
import { CircleHelp, FlaskConical, Gauge, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '@/components/frs/empty-state';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';
import {
    formatIdDate,
    formatIdNumber,
    getIngredientVisual,
} from '@/lib/frs-media';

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
    updated?: boolean;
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
            if (!menuId && active.length) {
                setMenuId(active[0].menu_id);
            }
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [menuId]);

    useEffect(() => {
        void load();
    }, [load]);

    async function runForecast(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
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
                response.updated
                    ? 'Perkiraan untuk menu dan tanggal ini berhasil diperbarui.'
                    : 'Perkiraan berhasil dihitung dari riwayat penjualan 56 hari terakhir.',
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
            setMessage('Tingkat selisih perkiraan berhasil dihitung.');
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    return (
        <>
            <Head title="Prediksi Menu" />
            <div className="frs-page space-y-6 p-5 md:p-7">
                <PageHeading
                    title="Prediksi Menu"
                    description="Perkirakan jumlah porsi terjual berdasarkan riwayat penjualan dan hitung kebutuhan bahan baku secara otomatis"
                />

                <Notice message={message} />
                <Notice message={error} tone="error" />

                <section className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)]">
                    <form
                        onSubmit={runForecast}
                        className="frs-panel p-5 md:p-6"
                    >
                        <div className="mb-5 flex items-center gap-3">
                            <span className="flex size-10 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                <TrendingUp className="size-5" />
                            </span>
                            <div>
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Jalankan Prediksi Permintaan
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Menggunakan histori penjualan berstatus
                                    SELESAI dalam 56 hari terakhir
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <label className="frs-field-label sm:col-span-3">
                                Menu Restoran
                                <select
                                    id="forecast-menu-id"
                                    name="menu_id"
                                    required
                                    className="frs-select"
                                    value={menuId}
                                    onChange={(e) => setMenuId(e.target.value)}
                                >
                                    <option value="">Pilih menu aktif</option>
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
                            <label className="frs-field-label">
                                Tanggal Target
                                <Input
                                    id="forecast-target-date"
                                    name="tanggal_prediksi"
                                    required
                                    type="date"
                                    min={new Date().toISOString().slice(0, 10)}
                                    value={targetDate}
                                    onChange={(e) =>
                                        setTargetDate(e.target.value)
                                    }
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                            </label>
                            <label className="frs-field-label">
                                Kepekaan Data Terbaru (Alpha)
                                <Input
                                    id="forecast-alpha"
                                    name="alpha"
                                    required
                                    min="0.01"
                                    max="1"
                                    step="0.01"
                                    type="number"
                                    value={alpha}
                                    onChange={(e) => setAlpha(e.target.value)}
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                                <span className="mt-1 block text-[11px] font-normal text-[#647569]">
                                    Nilai kecil (0,2–0,3) = lebih stabil; nilai
                                    besar (0,6–0,8) = cepat mengikuti lonjakan
                                    terbaru.
                                </span>
                            </label>
                            <div className="flex items-end">
                                <Button
                                    type="submit"
                                    disabled={busy || !menuId}
                                    className="h-10 w-full rounded-xl bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                >
                                    <FlaskConical className="size-4" />
                                    {busy
                                        ? 'Menghitung...'
                                        : 'Jalankan Prediksi'}
                                </Button>
                            </div>
                        </div>

                        <p className="mt-4 flex items-start gap-2 rounded-xl bg-[#f4f8f3] px-3.5 py-2.5 text-xs text-[#54665a]">
                            <CircleHelp className="mt-0.5 size-4 shrink-0 text-[#1f5a37]" />
                            <span>
                                <strong>Cara kerja perkiraan:</strong> Sistem
                                meratakan tren penjualan aktif sebelumnya (atur
                                kepekaannya lewat nilai <em>Alpha</em> agar
                                tidak terlalu kaget dengan fluktuasi sesaat),
                                lalu menyesuaikannya dengan pola hari ramai/sepi
                                dan mengecualikan hari khusus. Hasil ini adalah{' '}
                                <strong>estimasi</strong>, bukan angka pasti.
                            </span>
                        </p>
                    </form>

                    {/* Highlighted Prediction Output Card */}
                    <div className="frs-panel flex flex-col justify-between p-5 md:p-6">
                        <div>
                            <h2 className="text-base font-bold text-[#17241b]">
                                Hasil Proyeksi Porsi
                            </h2>
                            {result ? (
                                <>
                                    <p className="mt-1 text-xs text-[#647569]">
                                        Target{' '}
                                        {formatIdDate(
                                            result.prediction.tanggal_prediksi,
                                        )}{' '}
                                        · {result.prediction.prediction_id}
                                    </p>

                                    <div className="mt-5 rounded-2xl bg-gradient-to-br from-[#1f5a37] to-[#164227] p-5 text-white">
                                        <p className="text-xs font-medium text-white/75">
                                            Estimasi Permintaan
                                        </p>
                                        <p className="mt-1 text-4xl font-extrabold tracking-tight">
                                            {formatIdNumber(
                                                result.prediction
                                                    .prediksi_porsi,
                                            )}
                                            <span className="ml-2 text-base font-medium text-lime-200">
                                                porsi
                                            </span>
                                        </p>
                                    </div>

                                    <div className="mt-4 grid grid-cols-2 gap-3">
                                        <div className="rounded-xl bg-[#f4f7f3] p-3.5">
                                            <p className="text-[11px] font-medium text-[#647569]">
                                                Rata-rata Dasar Permintaan
                                            </p>
                                            <p className="mt-1 text-base font-bold text-[#17241b]">
                                                {Number(
                                                    result.prediction
                                                        .level_permintaan,
                                                ).toFixed(2)}{' '}
                                                <span className="text-xs font-normal text-[#647569]">
                                                    porsi
                                                </span>
                                            </p>
                                            <p className="mt-0.5 text-[10px] text-[#738378]">
                                                Tren dasar dari penjualan aktif
                                            </p>
                                        </div>
                                        <div className="rounded-xl bg-[#f4f7f3] p-3.5">
                                            <p className="text-[11px] font-medium text-[#647569]">
                                                Pengaruh Hari
                                            </p>
                                            <p className="mt-1 text-base font-bold text-[#17241b]">
                                                {Number(
                                                    result.prediction
                                                        .indeks_hari,
                                                ).toFixed(2)}
                                                x
                                            </p>
                                            <p className="mt-0.5 text-[10px] text-[#738378]">
                                                1,00x normal · &gt;1,00x hari
                                                ramai
                                            </p>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <EmptyState
                                    icon={TrendingUp}
                                    compact
                                    className="mt-4"
                                    title="Belum ada hasil proyeksi"
                                    description="Pilih menu restoran dan tanggal target di formulir sebelah kiri, lalu klik Jalankan Prediksi untuk menghitung proyeksi porsi dan kebutuhan bahan baku."
                                />
                            )}
                        </div>
                    </div>
                </section>

                {result && (
                    <section className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
                        <div className="frs-panel overflow-hidden">
                            <div className="border-b border-[#edf1ec] px-5 py-4">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Konversi Kebutuhan Bahan Baku
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Takaran resep dikalikan prediksi porsi dan
                                    faktor susut masing-masing bahan
                                </p>
                            </div>
                            <div className="divide-y divide-[#edf1ec]">
                                {result.ingredient_requirements.map((item) => {
                                    const visual = getIngredientVisual(
                                        item.nama_bahan,
                                    );
                                    return (
                                        <div
                                            key={item.ingredient_id}
                                            className="flex items-center justify-between px-5 py-3.5 text-sm"
                                        >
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
                                            <span className="font-bold text-[#1f5a37]">
                                                {formatIdNumber(item.jumlah, 3)}{' '}
                                                {item.satuan}
                                            </span>
                                        </div>
                                    );
                                })}
                                {result.ingredient_requirements.length ===
                                    0 && (
                                    <p className="p-6 text-sm text-[#6b7c71]">
                                        Menu ini belum memiliki rincian resep
                                        bahan.
                                    </p>
                                )}
                            </div>
                        </div>

                        <form
                            onSubmit={calculateMape}
                            className="frs-panel h-fit space-y-4 p-5"
                        >
                            <div className="flex items-center gap-2.5">
                                <span className="flex size-9 items-center justify-center rounded-xl bg-[#fef3e2] text-[#d97706]">
                                    <Gauge className="size-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        Cek Ketepatan Perkiraan
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        Bandingkan hasil perkiraan dengan
                                        penjualan sebenarnya
                                    </p>
                                </div>
                            </div>

                            <label className="frs-field-label">
                                Porsi Terjual Sebenarnya (Aktual)
                                <Input
                                    id="forecast-actual-portions"
                                    name="actual_portions"
                                    required
                                    min="1"
                                    step="1"
                                    type="number"
                                    placeholder="Masukkan jumlah porsi"
                                    value={actual}
                                    onChange={(e) => setActual(e.target.value)}
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                            </label>
                            <Button
                                type="submit"
                                variant="outline"
                                className="h-10 w-full rounded-xl border-[#dce4da] font-semibold text-[#1f5a37] hover:bg-[#ebf3e9]"
                            >
                                Hitung Tingkat Selisih
                            </Button>

                            {mape !== null && (
                                <div className="rounded-xl bg-[#f4f8f3] p-4 text-center">
                                    <p className="text-xs text-[#647569]">
                                        Tingkat Selisih Perkiraan (MAPE)
                                    </p>
                                    <p className="mt-1 text-2xl font-extrabold text-[#1f5a37]">
                                        {mape.toFixed(1)}%
                                    </p>
                                    <p className="mt-1 text-[11px] text-[#54665a]">
                                        {mape <= 15
                                            ? 'Sangat mendekati penjualan aktual.'
                                            : mape <= 30
                                              ? 'Selisih sedang — masih wajar sebagai panduan awal.'
                                              : 'Selisih cukup besar — pertimbangkan untuk menambah data riwayat atau menyesuaikan nilai Alpha.'}
                                    </p>
                                </div>
                            )}
                        </form>
                    </section>
                )}
            </div>
        </>
    );
}

ForecastsPage.layout = {
    breadcrumbs: [{ title: 'Prediksi Menu', href: '/forecasts' }],
};
