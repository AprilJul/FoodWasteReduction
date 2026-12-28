import { Head, Link, usePage } from '@inertiajs/react';
import {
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
import { dashboard, login, register } from '@/routes';

const coreCapabilities = [
    {
        title: 'PREDIKSI PERMINTAAN',
        description:
            'Proyeksi porsi menu harian berbasis data historis penjualan 56 hari, pengecualian hari khusus, dan dukungan Gemini AI dengan evaluasi MAPE.',
    },
    {
        title: 'KONTROL STOK FEFO',
        description:
            'Pencatatan bahan baku per batch lengkap dengan tanggal kedaluwarsa dan pengurangan otomatis berbasis First Expired, First Out.',
    },
    {
        title: 'PERENCANAAN PEMBELIAN',
        description:
            'Rekomendasi pembelian bahan baku terstruktur berdasarkan kebutuhan resep menu lengkap dengan alur persetujuan Manager.',
    },
    {
        title: 'PENCATATAN FOOD WASTE',
        description:
            'Pelacakan bahan rusak atau kedaluwarsa per batch untuk memantau rasio limbah pangan dan efisiensi penggunaan bahan baku.',
    },
];

const roleCards = [
    {
        icon: Store,
        tag: 'POS & Transaksi',
        role: 'KASIR',
        description:
            'Input pesanan pelanggan dengan validasi ketersediaan stok bahan baku sebelum checkout.',
    },
    {
        icon: LineChart,
        tag: 'Kontrol Penuh',
        role: 'MANAGER',
        description:
            'Pantau KPI operasional, jalankan prediksi menu, setujui rencana pembelian, dan kelola peran serta pemulihan akun.',
    },
    {
        icon: ChefHat,
        tag: 'Dapur & Batch',
        role: 'KITCHEN STAFF',
        description:
            'Proses antrean pesanan, pantau batch mendekati kedaluwarsa, dan catat food waste harian.',
    },
    {
        icon: ClipboardList,
        tag: 'Pengadaan',
        role: 'PURCHASING STAFF',
        description:
            'Kelola supplier, susun jadwal pembelian, ajukan purchase plan, dan catat penerimaan stok masuk.',
    },
];

const workflowSteps = [
    {
        step: '1',
        title: 'PREDIKSI & RENCANA BELI',
        description:
            'Manager menjalankan prediksi permintaan menu, sistem mengonversi kebutuhan bahan baku, lalu Purchasing Staff mengajukan rencana pembelian untuk disetujui.',
        icon: BarChart3,
    },
    {
        step: '2',
        title: 'STOK FEFO & TRANSAKSI POS',
        description:
            'Bahan baku masuk dicatat per batch kedaluwarsa. Setiap pesanan dari Kasir diproses dapur dengan pengurangan stok otomatis mengikuti urutan FEFO.',
        icon: Boxes,
    },
    {
        step: '3',
        title: 'EVALUASI WASTE & EFISIENSI',
        description:
            'Bahan yang rusak atau melewati batas simpan dicatat oleh Kitchen Staff agar Manager dapat mengevaluasi akurasi prediksi dan menekan limbah berikutnya.',
        icon: Leaf,
    },
];

export default function Welcome() {
    const { auth } = usePage().props;
    const isAuthenticated = Boolean(auth.user);

    return (
        <>
            <Head title="FRS — FoodWaste Reduction System" />

            <div className="min-h-screen scroll-smooth bg-white text-[#17241b]">
                {/* Top Navigation — 3-column symmetric editorial header */}
                <header className="sticky top-0 z-30 border-b border-[#e4eae2]/80 bg-[#f4f6f3]/90 backdrop-blur-md">
                    <div className="mx-auto grid max-w-7xl grid-cols-2 items-center px-5 py-3.5 md:grid-cols-3 lg:px-10">
                        <nav
                            aria-label="Navigasi utama"
                            className="hidden items-center gap-6 text-xs font-semibold tracking-wide text-[#425348] uppercase md:flex"
                        >
                            <a
                                href="#fitur"
                                className="transition-colors hover:text-[#1f5a37]"
                            >
                                Fitur
                            </a>
                            <a
                                href="#peran"
                                className="transition-colors hover:text-[#1f5a37]"
                            >
                                Peran
                            </a>
                            <a
                                href="#alur"
                                className="transition-colors hover:text-[#1f5a37]"
                            >
                                Alur
                            </a>
                        </nav>

                        <div className="flex items-center justify-start md:justify-center">
                            <Link
                                href="/"
                                className="inline-flex items-center"
                                aria-label="Beranda FRS"
                            >
                                <AppLogo />
                            </Link>
                        </div>

                        <div className="flex items-center justify-end gap-3">
                            {!isAuthenticated && (
                                <Link
                                    href={register()}
                                    className="inline-flex h-9 items-center justify-center rounded-xl border border-[#dce4da] bg-white px-4 text-xs font-semibold text-[#17241b] transition-colors hover:border-[#1f5a37] hover:text-[#1f5a37]"
                                >
                                    Daftar Akun
                                </Link>
                            )}
                        </div>
                    </div>
                </header>

                {/* Section 1: Editorial Hero Centerpiece */}
                <section className="relative overflow-hidden bg-[#f4f6f3] px-5 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:px-10 lg:pt-16 lg:pb-24">
                    <div className="mx-auto flex max-w-6xl flex-col items-center">
                        <div className="relative flex w-full items-center justify-center py-8 sm:py-12 lg:py-14">
                            {/* Large editorial display typography behind transparent bowl */}
                            <h1 className="pointer-events-none text-center text-[3.25rem] leading-[0.88] font-black tracking-tighter text-[#17241b]/[0.11] uppercase select-none sm:text-[5.5rem] md:text-[7rem] lg:text-[8.5rem]">
                                <span className="block">FOOD WASTE</span>
                                <span className="block">REDUCTION</span>
                                <span className="block">SYSTEM</span>
                            </h1>

                            {/* Optically centered transparent bowl floating over display text */}
                            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                                <img
                                    src="/images/hero-bowl-transparent.png"
                                    alt="Mangkuk hidangan segar operasional restoran FoodWaste Reduction System"
                                    className="w-[230px] -translate-y-1 object-contain drop-shadow-[0_24px_30px_rgba(22,60,37,0.28)] select-none sm:w-[330px] sm:-translate-y-2 md:w-[400px] lg:w-[450px]"
                                />
                            </div>
                        </div>

                        <p className="mt-4 max-w-xl text-center text-sm leading-relaxed text-[#526358] sm:text-base">
                            Sistem operasional restoran terpadu untuk prediksi
                            permintaan menu, pengelolaan stok bahan baku FEFO,
                            dan perencanaan pembelian tanpa limbah berlebih.
                        </p>

                        {/* Single primary CTA matching reference button + circular arrow */}
                        <div className="mt-8">
                            <Link
                                href={isAuthenticated ? dashboard() : login()}
                                className="group inline-flex items-center gap-2 focus-visible:outline-none"
                            >
                                <span className="inline-flex h-11 items-center justify-center rounded-xl bg-[#1f5a37] px-7 text-sm font-semibold text-white shadow-xs transition-colors duration-150 ease-in-out group-hover:bg-[#17462a] group-focus-visible:ring-[3px] group-focus-visible:ring-[#2c7248]/45">
                                    {isAuthenticated
                                        ? 'Buka Dashboard'
                                        : 'Masuk ke Sistem'}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="inline-flex size-11 items-center justify-center rounded-xl border border-[#dce4da] bg-white text-[#1f5a37] transition-all duration-150 ease-in-out group-hover:border-[#1f5a37] group-hover:bg-[#ebf2e9]"
                                >
                                    <ArrowRight className="size-4 transition-transform duration-150 ease-in-out group-hover:translate-x-0.5" />
                                </span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Section 2: Core Capabilities (2-column editorial split) */}
                <section
                    id="fitur"
                    className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:py-20 lg:px-10 lg:py-24"
                >
                    <h2 className="max-w-md text-3xl leading-[1.02] font-extrabold tracking-tight text-[#17241b] uppercase sm:text-4xl lg:text-[2.75rem]">
                        PRESISI OPERASIONAL DAPUR
                    </h2>

                    <div className="mt-10 grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
                        <div className="lg:col-span-5">
                            <div className="overflow-hidden rounded-2xl border border-[#e4eae2] bg-[#f4f6f3] p-5">
                                <img
                                    src="/images/login-eco-box.jpg"
                                    alt="Pengelolaan bahan pangan ramah lingkungan FRS"
                                    className="aspect-square w-full rounded-xl object-cover"
                                />
                            </div>
                        </div>

                        <div className="space-y-8 lg:col-span-7">
                            <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
                                {coreCapabilities.map((item) => (
                                    <div key={item.title} className="space-y-2">
                                        <h3 className="text-sm font-extrabold tracking-tight text-[#17241b] uppercase">
                                            {item.title}
                                        </h3>
                                        <p className="text-xs leading-relaxed text-[#5f6f64] sm:text-sm">
                                            {item.description}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            <p className="border-t border-[#e4eae2] pt-6 text-xs leading-relaxed text-[#526358] sm:text-sm">
                                Seluruh modul saling terhubung dalam satu basis
                                data operasional sehingga keputusan pembelian,
                                produksi dapur, dan pencatatan transaksi selalu
                                mengacu pada kondisi stok aktual.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Section 3: Role-Based Workspaces (4-column asymmetric showcase) */}
                <section
                    id="peran"
                    className="scroll-mt-20 border-y border-[#e4eae2]/70 bg-[#f7f8f5] px-5 py-16 sm:py-20 lg:px-10 lg:py-24"
                >
                    <div className="mx-auto max-w-6xl">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-3xl leading-[1.05] font-extrabold tracking-tight text-[#17241b] uppercase sm:text-4xl">
                                DIRANCANG UNTUK SETIAP PERAN
                            </h2>
                            <p className="mt-3 text-sm leading-relaxed text-[#5f6f64]">
                                Akses berbasis peran (RBAC) memastikan setiap
                                tim melihat metrik, menu, dan aksi yang relevan
                                dengan tanggung jawab hariannya.
                            </p>
                        </div>

                        <div className="mt-12 grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {roleCards.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <article
                                        key={item.role}
                                        tabIndex={0}
                                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#e4eae2] bg-white transition-[border-color,box-shadow] duration-200 ease-in-out outline-none hover:border-[#1f5a37]/30 hover:shadow-[0_14px_34px_-20px_rgba(22,60,37,0.35)] focus-visible:border-[#1f5a37] focus-visible:ring-[3px] focus-visible:ring-[#2c7248]/35 active:border-[#1f5a37]/30"
                                    >
                                        <div className="flex flex-col items-center justify-center px-6 py-9">
                                            <span className="flex size-14 items-center justify-center rounded-2xl bg-[#f4f6f3] text-[#1f5a37] transition-colors duration-200 ease-in-out group-hover:bg-[#ebf2e9] group-focus-visible:bg-[#ebf2e9] group-active:bg-[#ebf2e9]">
                                                <Icon
                                                    className="size-7"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                            <span className="mt-4 text-[11px] font-semibold tracking-wider text-[#5f6f64] uppercase">
                                                {item.tag}
                                            </span>
                                        </div>
                                        <div className="border-t border-[#edf1ec] bg-white px-6 py-5 text-[#17241b] transition-colors duration-200 ease-in-out group-hover:border-[#1f5a37] group-hover:bg-[#1f5a37] group-hover:text-white group-focus-visible:border-[#1f5a37] group-focus-visible:bg-[#1f5a37] group-focus-visible:text-white group-active:border-[#1f5a37] group-active:bg-[#1f5a37] group-active:text-white">
                                            <h3 className="text-sm font-extrabold tracking-wide uppercase">
                                                {item.role}
                                            </h3>
                                            <p className="mt-1.5 text-xs leading-relaxed text-[#5f6f64] transition-colors duration-200 ease-in-out group-hover:text-white/85 group-focus-visible:text-white/85 group-active:text-white/85">
                                                {item.description}
                                            </p>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Section 4: Integrated Operational Workflow (numbered steps) */}
                <section
                    id="alur"
                    className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:py-20 lg:px-10 lg:py-24"
                >
                    <div className="mx-auto max-w-2xl text-center">
                        <h2 className="text-3xl leading-[1.05] font-extrabold tracking-tight text-[#17241b] uppercase sm:text-4xl">
                            ALUR KERJA TERINTEGRASI
                        </h2>
                        <p className="mt-3 text-sm leading-relaxed text-[#5f6f64]">
                            Tiga tahap utama yang menghubungkan perencanaan
                            pembelian, operasional dapur, dan evaluasi limbah
                            secara berkelanjutan.
                        </p>
                    </div>

                    <div className="mt-12 grid gap-6 md:grid-cols-3">
                        {workflowSteps.map((item) => {
                            const Icon = item.icon;
                            return (
                                <article
                                    key={item.step}
                                    className="rounded-2xl border border-[#e4eae2] bg-white p-6"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="flex size-8 items-center justify-center rounded-full border border-[#dce4da] text-xs font-bold text-[#17241b] tabular-nums">
                                            {item.step}
                                        </span>
                                        <span className="flex size-9 items-center justify-center rounded-xl bg-[#ebf2e9] text-[#1f5a37]">
                                            <Icon
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    </div>
                                    <h3 className="mt-6 text-base font-extrabold tracking-tight text-[#17241b] uppercase">
                                        {item.title}
                                    </h3>
                                    <p className="mt-2 text-xs leading-relaxed text-[#5f6f64] sm:text-sm">
                                        {item.description}
                                    </p>
                                </article>
                            );
                        })}
                    </div>
                </section>

                {/* Minimalist Footer */}
                <footer className="border-t border-[#e4eae2] bg-[#f4f6f3] px-5 py-8 lg:px-10">
                    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
                        <AppLogo />
                        <p className="text-center text-xs text-[#5f6f64] sm:text-right">
                            © 2026 FoodWaste Reduction System (FRS) · Sistem
                            Operasional Restoran Berbasis Prediksi & FEFO
                        </p>
                    </div>
                </footer>
            </div>
        </>
    );
}
