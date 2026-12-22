import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BarChart3,
    Boxes,
    Leaf,
    ShoppingBasket,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { dashboard, login, register } from '@/routes';

export default function Welcome() {
    const { auth } = usePage().props;
    const features = [
        {
            icon: BarChart3,
            title: 'Perkirakan kebutuhan',
            body: 'Gunakan riwayat penjualan menu untuk merencanakan kebutuhan bahan.',
        },
        {
            icon: Boxes,
            title: 'Pantau persediaan',
            body: 'Lihat stok per batch, tanggal kedaluwarsa, dan alur FEFO.',
        },
        {
            icon: Leaf,
            title: 'Kurangi food waste',
            body: 'Catat bahan terbuang dan amati sumber pemborosan.',
        },
    ];

    return (
        <>
            <Head title="FoodWaste Reduction System" />
            <div className="min-h-screen bg-[#f6f8f4] text-[#18231d]">
                <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
                    <Link href="/" className="flex items-center gap-3">
                        <span className="rounded-xl bg-emerald-800 p-2 text-white">
                            <Leaf className="size-5" />
                        </span>
                        <span className="font-semibold tracking-tight">
                            FRS
                            <span className="ml-2 hidden font-normal text-muted-foreground sm:inline">
                                FoodWaste Reduction System
                            </span>
                        </span>
                    </Link>
                    <nav className="flex items-center gap-2">
                        {auth.user ? (
                            <Button asChild>
                                <Link href={dashboard()}>
                                    Buka dashboard
                                    <ArrowRight className="size-4" />
                                </Link>
                            </Button>
                        ) : (
                            <>
                                <Button variant="ghost" asChild>
                                    <Link href={login()}>Masuk</Link>
                                </Button>
                                <Button asChild>
                                    <Link href={register()}>Buat akun</Link>
                                </Button>
                            </>
                        )}
                    </nav>
                </header>
                <main>
                    <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.1fr_.9fr] lg:px-10 lg:py-24">
                        <div>
                            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/70 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-900">
                                <ShoppingBasket className="size-3.5" />
                                OPERASI RESTORAN BERBASIS DATA
                            </span>
                            <h1 className="mt-6 max-w-3xl text-5xl leading-[1.08] font-semibold tracking-[-0.04em] sm:text-6xl">
                                Beli bahan secukupnya. Sajikan dengan yakin.
                            </h1>
                            <p className="mt-5 max-w-xl text-lg leading-8 text-[#5a685f]">
                                Satukan data menu, penjualan, resep, dan
                                persediaan untuk membantu tim restoran
                                mengurangi kekurangan stok dan bahan terbuang.
                            </p>
                            <div className="mt-8 flex flex-wrap gap-3">
                                {auth.user ? (
                                    <Button size="lg" asChild>
                                        <Link href={dashboard()}>
                                            Lihat ringkasan
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>
                                ) : (
                                    <>
                                        <Button size="lg" asChild>
                                            <Link href={register()}>
                                                Mulai gunakan FRS
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button
                                            size="lg"
                                            variant="outline"
                                            asChild
                                        >
                                            <Link href={login()}>
                                                Masuk ke akun
                                            </Link>
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                        <div className="relative overflow-hidden rounded-[2rem] bg-[#dce9d9] p-6 sm:p-8">
                            <div className="absolute -top-20 -right-16 size-64 rounded-full bg-emerald-200/60 blur-2xl" />
                            <div className="relative rounded-2xl border border-white/70 bg-white/90 p-5 shadow-xl shadow-emerald-950/5 sm:p-7">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-muted-foreground">
                                            Perencanaan bahan hari ini
                                        </p>
                                        <h2 className="mt-1 text-xl font-semibold">
                                            Persediaan lebih terarah
                                        </h2>
                                    </div>
                                    <span className="rounded-xl bg-emerald-100 p-3 text-emerald-800">
                                        <Boxes className="size-5" />
                                    </span>
                                </div>
                                <div className="mt-6 grid grid-cols-2 gap-3">
                                    <div className="rounded-xl bg-[#f3f6f1] p-4">
                                        <p className="text-xs text-muted-foreground">
                                            Menu aktif
                                        </p>
                                        <p className="mt-2 text-2xl font-semibold">
                                            Katalog
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-[#f3f6f1] p-4">
                                        <p className="text-xs text-muted-foreground">
                                            Stok bahan
                                        </p>
                                        <p className="mt-2 text-2xl font-semibold">
                                            Per batch
                                        </p>
                                    </div>
                                </div>
                                <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="font-medium">
                                            Rekomendasi pembelian
                                        </span>
                                        <span className="text-emerald-800">
                                            Berdasarkan prediksi
                                        </span>
                                    </div>
                                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-emerald-100">
                                        <div className="h-full w-3/4 rounded-full bg-emerald-700" />
                                    </div>
                                    <p className="mt-3 text-xs text-muted-foreground">
                                        Pesanan · Resep · Prediksi · Persediaan
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>
                    <section className="border-y border-[#e6ebe4] bg-white/70">
                        <div className="mx-auto grid max-w-7xl gap-4 px-6 py-12 md:grid-cols-3 lg:px-10">
                            {features.map(({ icon: Icon, title, body }) => (
                                <article
                                    key={title}
                                    className="rounded-2xl border border-[#e8ede6] bg-white p-5"
                                >
                                    <span className="inline-flex rounded-xl bg-emerald-50 p-2.5 text-emerald-800">
                                        <Icon className="size-5" />
                                    </span>
                                    <h3 className="mt-4 font-semibold">
                                        {title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                                        {body}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </section>
                </main>
                <footer className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-6 py-6 text-xs text-muted-foreground lg:px-10">
                    <span>FoodWaste Reduction System</span>
                    <span>
                        Perencanaan yang lebih baik untuk mengurangi pemborosan.
                    </span>
                </footer>
            </div>
        </>
    );
}
