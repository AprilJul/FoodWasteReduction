import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowRight,
    BarChart3,
    Boxes,
    ChefHat,
    ClipboardList,
    Leaf,
    LineChart,
    Store,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { Button } from '@/components/ui/button';
import { dashboard, login, register } from '@/routes';

export default function Welcome() {
    const { auth } = usePage().props;

    const featureHighlights = [
        {
            icon: BarChart3,
            title: 'Prediksi Menu',
            subtitle: 'Berbasis Machine Learning',
        },
        {
            icon: Boxes,
            title: 'Manajemen Inventori',
            subtitle: 'dan Bahan Baku',
        },
        {
            icon: Leaf,
            title: 'Monitoring Food Waste',
            subtitle: 'dan Laporan',
        },
    ];

    const roleWorkflows = [
        {
            icon: Store,
            role: 'Kasir (POS)',
            desc: 'Input pesanan pelanggan dengan katalog menu visual, keranjang instan, dan perhitungan transaksi cepat.',
        },
        {
            icon: LineChart,
            role: 'Manager',
            desc: 'Pantau KPI penjualan, tren prediksi vs aktual, waste rate, efisiensi bahan baku, dan persetujuan purchase plan.',
        },
        {
            icon: ClipboardList,
            role: 'Purchasing Staff',
            desc: 'Kelola rekomendasi pembelian berbasis prediksi menu, evaluasi stok, supplier, dan pengajuan rencana pembelian.',
        },
        {
            icon: ChefHat,
            role: 'Kitchen Staff',
            desc: 'Kontrol stok bahan per batch FEFO, pantau bahan hampir kedaluwarsa, produksi pesanan, dan pencatatan food waste.',
        },
    ];

    return (
        <>
            <Head title="FRS — FoodWaste Reduction System" />
            <div className="min-h-screen scroll-smooth bg-[#f6f8f4] text-[#17241b]">
                {/* Header */}
                <header className="sticky top-0 z-30 border-b border-[#e6ece4]/80 bg-[#f6f8f4]/90 backdrop-blur-md">
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-10">
                        <Link href="/" className="shrink-0">
                            <AppLogo />
                        </Link>

                        <nav className="hidden items-center gap-8 text-sm font-medium text-[#3b4b40] md:flex">
                            <a
                                href="#beranda"
                                className="transition hover:text-[#1f5a37]"
                            >
                                Beranda
                            </a>
                            <a
                                href="#fitur"
                                className="transition hover:text-[#1f5a37]"
                            >
                                Fitur
                            </a>
                            <a
                                href="#tentang"
                                className="transition hover:text-[#1f5a37]"
                            >
                                Tentang
                            </a>
                            <a
                                href="#dampak"
                                className="transition hover:text-[#1f5a37]"
                            >
                                Dampak
                            </a>
                        </nav>

                        <div className="flex items-center gap-2.5">
                            {auth.user ? (
                                <Button
                                    asChild
                                    className="rounded-xl bg-[#1f5a37] px-5 font-semibold text-white hover:bg-[#18472b]"
                                >
                                    <Link href={dashboard()}>
                                        Dashboard
                                        <ArrowRight className="size-4" />
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    asChild
                                    className="rounded-xl bg-[#1f5a37] px-6 font-semibold text-white hover:bg-[#18472b]"
                                >
                                    <Link href={login()}>Login</Link>
                                </Button>
                            )}
                        </div>
                    </div>
                </header>

                <main>
                    {/* Hero Section */}
                    <section
                        id="beranda"
                        className="relative overflow-hidden pt-10 pb-14 lg:pt-14 lg:pb-16"
                    >
                        {/* Organic soft background tint on right */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute top-0 right-0 hidden h-[540px] w-[48%] rounded-bl-[180px] bg-gradient-to-br from-[#e2efe0] via-[#d2e4ce] to-[#c4dcbf]/80 lg:block"
                        />

                        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1.08fr_0.92fr] lg:px-10">
                            <div className="max-w-xl">
                                <span className="inline-flex items-center rounded-full bg-[#e5efe2] px-4 py-1.5 text-xs font-semibold text-[#235838]">
                                    FoodWaste Reduction System
                                </span>

                                <h1 className="mt-5 text-4xl leading-[1.12] font-extrabold tracking-[-0.03em] text-[#142319] sm:text-5xl lg:text-[3.25rem]">
                                    Kurangi Food Waste, Tingkatkan Efisiensi
                                    Operasional Restoran
                                </h1>

                                <p className="mt-5 text-base leading-7 text-[#536459] sm:text-[17px]">
                                    Sistem terintegrasi untuk memprediksi
                                    kebutuhan menu, mengelola pembelian bahan
                                    baku, memantau inventori, dan mengurangi
                                    food waste secara data-driven.
                                </p>

                                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                                    {auth.user ? (
                                        <Button
                                            size="lg"
                                            asChild
                                            className="h-12 rounded-xl bg-[#1f5a37] px-7 text-sm font-semibold text-white shadow-md shadow-[#1f5a37]/20 hover:bg-[#17462a]"
                                        >
                                            <Link href={dashboard()}>
                                                Buka Dashboard
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                    ) : (
                                        <>
                                            <Button
                                                size="lg"
                                                asChild
                                                className="h-12 rounded-xl bg-[#1f5a37] px-7 text-sm font-semibold text-white shadow-md shadow-[#1f5a37]/20 hover:bg-[#17462a]"
                                            >
                                                <Link href={register()}>
                                                    Mulai Sekarang
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                            <Button
                                                size="lg"
                                                variant="outline"
                                                asChild
                                                className="h-12 rounded-xl border-[#cdd8ca] bg-white px-7 text-sm font-semibold text-[#1c3325] hover:bg-[#edf3eb]"
                                            >
                                                <Link href={login()}>
                                                    Login
                                                </Link>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Hero Bowl Visual + Floating -32% Card */}
                            <div className="relative mx-auto w-full max-w-[460px] lg:max-w-none">
                                <div className="relative overflow-hidden rounded-[2.25rem] border border-white/80 bg-[#d5e5d0] p-4 shadow-[0_24px_60px_-28px_rgba(24,71,43,0.35)] sm:p-5">
                                    <img
                                        src="/images/hero-bowl.jpg"
                                        alt="Hidangan restoran segar dalam mangkuk keramik"
                                        className="aspect-square w-full rounded-[1.75rem] object-cover"
                                    />
                                    {/* Floating KPI Stat Badge matching reference */}
                                    <div className="absolute top-6 right-6 rounded-2xl border border-[#e6ede4] bg-white/95 px-5 py-4 shadow-[0_14px_34px_-12px_rgba(20,56,35,0.28)] backdrop-blur-sm">
                                        <div className="flex items-center gap-1.5 text-2xl font-extrabold tracking-tight text-[#142319] sm:text-3xl">
                                            <ArrowDown className="size-6 stroke-[2.75] text-[#459c3c]" />
                                            <span>-32%</span>
                                        </div>
                                        <p className="mt-0.5 text-sm font-semibold text-[#2b3b30]">
                                            Food Waste
                                        </p>
                                        <p className="text-xs text-[#647569]">
                                            (3 bulan terakhir)
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Bottom 3 Feature Highlight Cards */}
                        <div
                            id="fitur"
                            className="relative mx-auto mt-12 max-w-7xl px-6 lg:px-10"
                        >
                            <div className="grid gap-4 md:grid-cols-3">
                                {featureHighlights.map(
                                    ({ icon: Icon, title, subtitle }) => (
                                        <article
                                            key={title}
                                            className="flex items-center gap-4 rounded-2xl border border-[#e3eae1] bg-white px-6 py-5 shadow-[0_10px_28px_-20px_rgba(22,60,37,0.3)] transition hover:border-[#c8dcc4]"
                                        >
                                            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#eaf3e7] text-[#1f5a37]">
                                                <Icon className="size-6" />
                                            </span>
                                            <div>
                                                <h2 className="text-base font-bold text-[#17241b]">
                                                    {title}
                                                </h2>
                                                <p className="text-sm text-[#5c6d62]">
                                                    {subtitle}
                                                </p>
                                            </div>
                                        </article>
                                    ),
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Tentang / Role-based Operations Section */}
                    <section
                        id="tentang"
                        className="border-t border-[#e5ebe3] bg-white py-16"
                    >
                        <div className="mx-auto max-w-7xl px-6 lg:px-10">
                            <div className="max-w-2xl">
                                <span className="text-xs font-bold tracking-[0.14em] text-[#1f5a37] uppercase">
                                    Terintegrasi Per Role
                                </span>
                                <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#142319]">
                                    Satu platform untuk seluruh tim restoran
                                </h2>
                                <p className="mt-3 text-sm leading-6 text-[#5b6c61]">
                                    Setiap peran mendapatkan ruang kerja khusus
                                    yang terhubung langsung ke data penjualan,
                                    resep, stok FEFO, dan rencana pengadaan.
                                </p>
                            </div>

                            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                                {roleWorkflows.map(
                                    ({ icon: Icon, role, desc }) => (
                                        <article
                                            key={role}
                                            className="rounded-2xl border border-[#e4eae2] bg-[#f8faf7] p-6 transition hover:border-[#c5dac1] hover:bg-white"
                                        >
                                            <span className="inline-flex size-11 items-center justify-center rounded-xl bg-[#e7f2e5] text-[#1f5a37]">
                                                <Icon className="size-5" />
                                            </span>
                                            <h3 className="mt-4 text-base font-bold text-[#17241b]">
                                                {role}
                                            </h3>
                                            <p className="mt-2 text-sm leading-6 text-[#5c6d62]">
                                                {desc}
                                            </p>
                                        </article>
                                    ),
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Dampak Section */}
                    <section id="dampak" className="py-16">
                        <div className="mx-auto max-w-7xl px-6 lg:px-10">
                            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#1b5232] via-[#17462a] to-[#113520] p-8 text-white shadow-xl sm:p-12">
                                <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                                    <div>
                                        <span className="inline-flex rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-lime-200">
                                            Dampak Operasional Nyata
                                        </span>
                                        <h2 className="mt-4 text-3xl font-bold tracking-tight">
                                            Keputusan stok lebih akurat, limbah
                                            dapur lebih terkendali
                                        </h2>
                                        <p className="mt-3 max-w-xl text-sm leading-6 text-white/80">
                                            Dengan menggabungkan prediksi
                                            permintaan harian, pemantauan batch
                                            FEFO, dan persetujuan purchase plan,
                                            restoran menekan biaya bahan
                                            terbuang tanpa mengorbankan
                                            ketersediaan menu.
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        {[
                                            {
                                                value: '-32%',
                                                label: 'Penurunan Food Waste',
                                            },
                                            {
                                                value: '95,8%',
                                                label: 'Efisiensi Bahan Baku',
                                            },
                                            {
                                                value: 'FEFO',
                                                label: 'Kontrol Batch Otomatis',
                                            },
                                            {
                                                value: '4 Role',
                                                label: 'Alur Kerja Terpadu',
                                            },
                                        ].map((metric) => (
                                            <div
                                                key={metric.label}
                                                className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-xs"
                                            >
                                                <p className="text-2xl font-extrabold text-lime-200">
                                                    {metric.value}
                                                </p>
                                                <p className="mt-1 text-xs text-white/80">
                                                    {metric.label}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>

                <footer className="border-t border-[#e5ebe3] bg-white">
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-xs text-[#617166] lg:px-10">
                        <span className="font-semibold text-[#1f5a37]">
                            FRS · FoodWaste Reduction System
                        </span>
                        <span>
                            Sistem Pengelolaan Operasional Restoran Berbasis
                            Prediksi dan Reduksi Food Waste.
                        </span>
                    </div>
                </footer>
            </div>
        </>
    );
}
