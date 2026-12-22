import { Head } from '@inertiajs/react';
import {
    AlertTriangle,
    Boxes,
    CalendarClock,
    Leaf,
    ShoppingBasket,
    Utensils,
} from 'lucide-react';
import { dashboard } from '@/routes';

type Props = {
    summary: {
        menus: number;
        ingredients: number;
        lowStock: number;
        wasteThisMonth: number;
    };
    expiringBatches: Array<{
        batch_id: string;
        nama_bahan: string;
        jumlah_stok: string;
        satuan: string;
        tanggal_kedaluwarsa: string;
    }>;
    recommendations: Array<{
        recommendation_id: string;
        nama_bahan: string;
        satuan: string;
        jumlah_disarankan: string;
        tanggal_evaluasi: string;
    }>;
};

const idDate = (value: string) =>
    new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(
        new Date(value),
    );
const idNumber = (value: number | string) =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(
        Number(value),
    );

export default function Dashboard({
    summary,
    expiringBatches,
    recommendations,
}: Props) {
    const cards = [
        {
            label: 'Menu aktif',
            value: summary.menus,
            icon: Utensils,
            tone: 'text-emerald-700 bg-emerald-50',
        },
        {
            label: 'Bahan baku',
            value: summary.ingredients,
            icon: Boxes,
            tone: 'text-sky-700 bg-sky-50',
        },
        {
            label: 'Bahan perlu dibeli',
            value: summary.lowStock,
            icon: AlertTriangle,
            tone: 'text-amber-700 bg-amber-50',
        },
        {
            label: 'Limbah bulan ini',
            value: `${idNumber(summary.wasteThisMonth)} unit`,
            icon: Leaf,
            tone: 'text-rose-700 bg-rose-50',
        },
    ];

    return (
        <>
            <Head title="Ringkasan operasional" />
            <main className="space-y-8 p-4 md:p-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-sm font-medium text-emerald-700">
                            FOODWASTE REDUCTION SYSTEM
                        </p>
                        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                            Ringkasan operasional
                        </h1>
                        <p className="mt-2 text-muted-foreground">
                            Pantau persediaan, risiko kedaluwarsa, dan rencana
                            pembelian restoran.
                        </p>
                    </div>
                    <div className="rounded-xl border bg-background px-4 py-3 text-sm text-muted-foreground">
                        {idDate(new Date().toISOString())}
                    </div>
                </header>
                <section
                    className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                    aria-label="Ringkasan"
                >
                    {cards.map(({ label, value, icon: Icon, tone }) => (
                        <article
                            key={label}
                            className="rounded-2xl border bg-card p-5 shadow-sm"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-sm text-muted-foreground">
                                    {label}
                                </span>
                                <span className={`rounded-xl p-2 ${tone}`}>
                                    <Icon className="size-5" />
                                </span>
                            </div>
                            <p className="mt-4 text-3xl font-semibold">
                                {value}
                            </p>
                        </article>
                    ))}
                </section>
                <section className="grid gap-6 xl:grid-cols-2">
                    <article className="overflow-hidden rounded-2xl border bg-card">
                        <div className="flex items-center gap-3 border-b p-5">
                            <CalendarClock className="size-5 text-amber-700" />
                            <div>
                                <h2 className="font-semibold">
                                    Segera kedaluwarsa
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Batch dengan tanggal kedaluwarsa dalam 7
                                    hari.
                                </p>
                            </div>
                        </div>
                        {expiringBatches.length ? (
                            <div className="divide-y">
                                {expiringBatches.map((batch) => (
                                    <div
                                        key={batch.batch_id}
                                        className="flex items-center justify-between gap-4 px-5 py-4"
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {batch.nama_bahan}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                Batch {batch.batch_id} ·{' '}
                                                {idNumber(batch.jumlah_stok)}{' '}
                                                {batch.satuan}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium whitespace-nowrap text-amber-800">
                                            {idDate(batch.tanggal_kedaluwarsa)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="p-6 text-sm text-muted-foreground">
                                Tidak ada batch yang mendekati tanggal
                                kedaluwarsa.
                            </p>
                        )}
                    </article>
                    <article className="overflow-hidden rounded-2xl border bg-card">
                        <div className="flex items-center gap-3 border-b p-5">
                            <ShoppingBasket className="size-5 text-emerald-700" />
                            <div>
                                <h2 className="font-semibold">
                                    Rekomendasi pembelian
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Hasil evaluasi persediaan terbaru.
                                </p>
                            </div>
                        </div>
                        {recommendations.length ? (
                            <div className="divide-y">
                                {recommendations.map((item) => (
                                    <div
                                        key={item.recommendation_id}
                                        className="flex items-center justify-between gap-4 px-5 py-4"
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {item.nama_bahan}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                Evaluasi{' '}
                                                {idDate(item.tanggal_evaluasi)}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">
                                            {idNumber(item.jumlah_disarankan)}{' '}
                                            {item.satuan}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="p-6 text-sm text-muted-foreground">
                                Belum ada rekomendasi pembelian. Jalankan
                                evaluasi persediaan untuk memulainya.
                            </p>
                        )}
                    </article>
                </section>
            </main>
        </>
    );
}

Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
