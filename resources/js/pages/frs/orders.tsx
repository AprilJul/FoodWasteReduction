import { Head, usePage } from '@inertiajs/react';
import {
    Calendar,
    Check,
    ClipboardList,
    Clock,
    CookingPot,
    CreditCard,
    Minus,
    Plus,
    ReceiptText,
    Search,
    ShoppingBag,
    Store,
    Trash2,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/frs/empty-state';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';
import {
    formatRupiah,
    getMenuImage,
    inferMenuCategory,
    type MenuCategory,
} from '@/lib/frs-media';

type Menu = {
    menu_id: string;
    nama_menu: string;
    harga_jual: string;
    status_aktif: boolean;
};

type Order = {
    order_id: string;
    tanggal_waktu: string;
    status_pesanan: string;
};

type OrderDetail = {
    order_detail_id: string;
    nama_menu: string;
    jumlah_porsi: number;
};

type OrderView = Order & { details: OrderDetail[] };
type PageData<T> = { data: T[] };
type PaginatedData<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
};

type CartItem = {
    menu: Menu;
    qty: number;
};

const statusStyle: Record<string, string> = {
    MENUNGGU: 'bg-[#fef3e2] text-[#b45309]',
    DIPROSES: 'bg-[#e6f3fb] text-[#0369a1]',
    SELESAI: 'bg-[#e8f4e7] text-[#1f5a37]',
    BATAL: 'bg-[#f1f3f1] text-[#647569]',
};

const CATEGORIES: Array<'Semua' | MenuCategory> = [
    'Semua',
    'Makanan',
    'Minuman',
    'Snack',
];

function uniqueDetailId(index: number): string {
    const base = newFrsId('ODT');
    const prefix = base.slice(0, 11);
    const tail = (Number(base.slice(11)) + index) % 100000;
    return `${prefix}${String(tail).padStart(5, '0')}`;
}

export default function OrdersPage() {
    const page = usePage();
    const { auth } = page.props;
    const role = auth.user.role ?? 'KASIR';
    const canProcess = role === 'KITCHEN_STAFF';
    const canCancel = role === 'KASIR';
    const canCreate = role === 'KASIR';

    const urlTab = useMemo(() => {
        const search = page.url.split('?')[1] ?? '';
        return new URLSearchParams(search).get('tab') ?? '';
    }, [page.url]);

    const [activeTab, setActiveTab] = useState<'pos' | 'history'>(() =>
        urlTab === 'history' || !canCreate ? 'history' : 'pos',
    );

    useEffect(() => {
        if (urlTab === 'history') {
            setActiveTab('history');
        } else if (canCreate) {
            setActiveTab('pos');
        }
    }, [urlTab, canCreate]);

    const [orders, setOrders] = useState<Order[]>([]);
    const [orderPage, setOrderPage] = useState(1);
    const [orderLastPage, setOrderLastPage] = useState(1);
    const [orderTotal, setOrderTotal] = useState(0);
    const [orderFrom, setOrderFrom] = useState<number | null>(null);
    const [orderTo, setOrderTo] = useState<number | null>(null);
    const [orderSearch, setOrderSearch] = useState('');
    const [menus, setMenus] = useState<Menu[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<
        'Semua' | MenuCategory
    >('Semua');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [selectedOrder, setSelectedOrder] = useState<OrderView | null>(null);
    const [statusFilter, setStatusFilter] = useState<string>('SEMUA');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 30_000);
        return () => window.clearInterval(timer);
    }, []);

    const loadOrders = useCallback(async () => {
        try {
            const params = new URLSearchParams();
            params.set('page', String(orderPage));
            if (statusFilter !== 'SEMUA') {
                params.set('status', statusFilter);
            }
            if (orderSearch.trim() !== '') {
                params.set('search', orderSearch.trim());
            }

            const orderData = await frsApi<PaginatedData<Order>>(
                `/api/orders?${params.toString()}`,
            );
            setOrders(orderData.data);
            setOrderPage(orderData.current_page);
            setOrderLastPage(orderData.last_page);
            setOrderTotal(orderData.total);
            setOrderFrom(orderData.from);
            setOrderTo(orderData.to);
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [orderPage, orderSearch, statusFilter]);

    const loadMenus = useCallback(async () => {
        if (!canCreate) return;
        try {
            const menuData = await frsApi<PageData<Menu>>('/api/menus');
            setMenus(menuData.data.filter((menu) => menu.status_aktif));
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [canCreate]);

    useEffect(() => {
        void loadOrders();
    }, [loadOrders]);

    useEffect(() => {
        void loadMenus();
    }, [loadMenus]);

    const filteredMenus = useMemo(() => {
        return menus.filter((menu) => {
            const matchesText = menu.nama_menu
                .toLowerCase()
                .includes(searchQuery.trim().toLowerCase());
            const matchesCat =
                selectedCategory === 'Semua' ||
                inferMenuCategory(menu.nama_menu) === selectedCategory;
            return matchesText && matchesCat;
        });
    }, [menus, searchQuery, selectedCategory]);

    const filteredOrders = useMemo(() => {
        if (statusFilter === 'SEMUA') return orders;
        return orders.filter((order) => order.status_pesanan === statusFilter);
    }, [orders, statusFilter]);

    const totalCartItems = useMemo(
        () => cart.reduce((sum, item) => sum + item.qty, 0),
        [cart],
    );
    const subtotal = useMemo(
        () =>
            cart.reduce(
                (sum, item) => sum + Number(item.menu.harga_jual) * item.qty,
                0,
            ),
        [cart],
    );
    const tax = Math.round(subtotal * 0.1);
    const grandTotal = subtotal + tax;

    function addToCart(menu: Menu) {
        setCart((prev) => {
            const existing = prev.find(
                (item) => item.menu.menu_id === menu.menu_id,
            );
            if (existing) {
                return prev.map((item) =>
                    item.menu.menu_id === menu.menu_id
                        ? { ...item, qty: item.qty + 1 }
                        : item,
                );
            }
            return [...prev, { menu, qty: 1 }];
        });
    }

    function updateCartQty(menuId: string, delta: number) {
        setCart((prev) =>
            prev
                .map((item) =>
                    item.menu.menu_id === menuId
                        ? { ...item, qty: item.qty + delta }
                        : item,
                )
                .filter((item) => item.qty > 0),
        );
    }

    async function checkoutOrder() {
        if (cart.length === 0) return;
        setBusy(true);
        setError('');
        setMessage('');
        try {
            const timestamp = new Date()
                .toISOString()
                .slice(0, 19)
                .replace('T', ' ');
            const orderId = newFrsId('ORD');
            await frsApi('/api/orders', {
                method: 'POST',
                body: JSON.stringify({
                    order_id: orderId,
                    tanggal_waktu: timestamp,
                    details: cart.map((item, idx) => ({
                        order_detail_id: uniqueDetailId(idx),
                        menu_id: item.menu.menu_id,
                        jumlah_porsi: item.qty,
                    })),
                }),
            });
            setCart([]);
            setMessage(
                `Transaksi ${orderId} berhasil dicatat dan diteruskan ke dapur (Status: MENUNGGU).`,
            );
            setOrderPage(1);
            await loadOrders();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function openOrder(order: Order) {
        setError('');
        try {
            setSelectedOrder(
                await frsApi<OrderView>(`/api/orders/${order.order_id}`),
            );
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    async function perform(
        orderId: string,
        action: 'process' | 'complete' | 'cancel',
    ) {
        setError('');
        setMessage('');
        try {
            const response = await frsApi<Order>(
                `/api/orders/${orderId}/${action}`,
                { method: 'POST' },
            );
            setMessage(
                `Status pesanan ${orderId} diperbarui menjadi ${response.status_pesanan}.`,
            );
            await loadOrders();
            if (selectedOrder?.order_id === orderId) {
                await openOrder(response);
            }
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    const formattedDate = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(now);

    const formattedTime = new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(now);

    return (
        <>
            <Head
                title={
                    activeTab === 'pos'
                        ? 'Kasir (Point of Sale)'
                        : role === 'KITCHEN_STAFF'
                          ? 'Jadwal Produksi Dapur'
                          : 'Riwayat Transaksi'
                }
            />
            <main className="frs-page space-y-5 p-5 md:p-7">
                {/* Header matching Panel 3 */}
                <PageHeading
                    title={
                        activeTab === 'pos'
                            ? 'Kasir (Point of Sale)'
                            : role === 'KITCHEN_STAFF'
                              ? 'Jadwal Produksi & Pesanan'
                              : 'Riwayat Transaksi'
                    }
                    description={
                        activeTab === 'pos'
                            ? 'Input pesanan pelanggan dan proses transaksi'
                            : role === 'KITCHEN_STAFF'
                              ? 'Proses pesanan masuk, keluarkan stok FEFO, dan selesaikan produksi dapur'
                              : 'Pantau seluruh transaksi pesanan pelanggan dan status proses dapur'
                    }
                    action={
                        <>
                            <div className="inline-flex h-10 items-center divide-x divide-[#e4eae2] rounded-xl border border-[#dce4da] bg-white text-xs font-medium text-[#3b4c41] shadow-2xs">
                                <span className="inline-flex items-center gap-1.5 px-3.5">
                                    <Calendar className="size-3.5 text-[#1f5a37]" />
                                    {formattedDate}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3.5 font-semibold text-[#17241b]">
                                    <Clock className="size-3.5 text-[#1f5a37]" />
                                    {formattedTime}
                                </span>
                            </div>

                            {canCreate && (
                                <div className="inline-flex rounded-xl border border-[#dce4da] bg-white p-1 shadow-2xs">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('pos')}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                            activeTab === 'pos'
                                                ? 'bg-[#1f5a37] text-white'
                                                : 'text-[#4d5e53] hover:text-[#17241b]'
                                        }`}
                                    >
                                        <Store className="size-3.5" />
                                        Kasir (POS)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('history')}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                            activeTab === 'history'
                                                ? 'bg-[#1f5a37] text-white'
                                                : 'text-[#4d5e53] hover:text-[#17241b]'
                                        }`}
                                    >
                                        <ReceiptText className="size-3.5" />
                                        Riwayat ({orderTotal})
                                    </button>
                                </div>
                            )}
                        </>
                    }
                />

                <Notice message={message} />
                <Notice message={error} tone="error" />

                {/* ====================================================== */}
                {/* TAB 1: KASIR POINT OF SALE (Reference Panel 3)         */}
                {/* ====================================================== */}
                {activeTab === 'pos' && canCreate && (
                    <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_370px]">
                        {/* Left: Search, Category Pills, Menu Cards Grid */}
                        <div className="space-y-4">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#738378]" />
                                <Input
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)
                                    }
                                    placeholder="Cari menu..."
                                    className="h-11 rounded-xl border-[#dce4da] bg-white pl-11 text-sm shadow-2xs focus-visible:border-[#1f5a37] focus-visible:ring-[#1f5a37]/15"
                                />
                            </div>

                            {/* Category Pills */}
                            <div className="flex flex-wrap gap-2">
                                {CATEGORIES.map((category) => {
                                    const active =
                                        selectedCategory === category;
                                    return (
                                        <button
                                            key={category}
                                            type="button"
                                            onClick={() =>
                                                setSelectedCategory(category)
                                            }
                                            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                                                active
                                                    ? 'bg-[#1f5a37] text-white shadow-xs'
                                                    : 'border border-[#dce4da] bg-white text-[#3f5045] hover:bg-[#ebf2e9]'
                                            }`}
                                        >
                                            {category}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Menu Grid */}
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredMenus.map((menu) => {
                                    const inCart = cart.find(
                                        (c) => c.menu.menu_id === menu.menu_id,
                                    );
                                    return (
                                        <article
                                            key={menu.menu_id}
                                            onClick={() => addToCart(menu)}
                                            className="group frs-panel cursor-pointer overflow-hidden p-2.5 transition hover:-translate-y-0.5 hover:border-[#bdd4b9]"
                                        >
                                            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#eef2ec]">
                                                <img
                                                    src={getMenuImage(
                                                        menu.nama_menu,
                                                    )}
                                                    alt={menu.nama_menu}
                                                    className="size-full object-cover transition duration-300 group-hover:scale-105"
                                                />
                                                {inCart && (
                                                    <span className="absolute top-2 right-2 rounded-full bg-[#1f5a37] px-2.5 py-0.5 text-xs font-bold text-white shadow-sm">
                                                        {inCart.qty}x
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-3 flex items-end justify-between gap-2 px-1 pb-0.5">
                                                <div className="min-w-0">
                                                    <h3 className="truncate text-sm font-bold text-[#17241b]">
                                                        {menu.nama_menu}
                                                    </h3>
                                                    <p className="mt-0.5 text-xs font-semibold text-[#55665b]">
                                                        {formatRupiah(
                                                            menu.harga_jual,
                                                        )}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    aria-label={`Tambah ${menu.nama_menu}`}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        addToCart(menu);
                                                    }}
                                                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#1f5a37] text-white shadow-xs transition hover:bg-[#17462a]"
                                                >
                                                    <Plus className="size-4" />
                                                </button>
                                            </div>
                                        </article>
                                    );
                                })}

                                {filteredMenus.length === 0 && (
                                    <div className="frs-panel col-span-full">
                                        <EmptyState
                                            icon={ShoppingBag}
                                            title="Tidak ada menu aktif yang cocok"
                                            description="Ubah kata kunci pencarian atau pilih kategori lain. Pastikan menu sudah berstatus aktif di halaman Resep & Menu."
                                            action={
                                                (searchQuery ||
                                                    selectedCategory !==
                                                        'Semua') && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setSearchQuery('');
                                                            setSelectedCategory(
                                                                'Semua',
                                                            );
                                                        }}
                                                        className="h-9 rounded-xl text-xs font-semibold"
                                                    >
                                                        Reset Filter
                                                    </Button>
                                                )
                                            }
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right: Order Cart Panel matching Reference Panel 3 */}
                        <aside className="frs-panel sticky top-6 flex flex-col overflow-hidden p-5">
                            <div className="flex items-center justify-between border-b border-[#edf1ec] pb-3.5">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Pesanan ({totalCartItems})
                                </h2>
                                {cart.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setCart([])}
                                        className="text-xs font-semibold text-[#d43f3a] hover:underline"
                                    >
                                        Hapus Semua
                                    </button>
                                )}
                            </div>

                            <div className="my-3 max-h-[340px] divide-y divide-[#f0f3ef] overflow-y-auto">
                                {cart.map(({ menu, qty }) => (
                                    <div
                                        key={menu.menu_id}
                                        className="flex items-center gap-3 py-3"
                                    >
                                        <img
                                            src={getMenuImage(menu.nama_menu)}
                                            alt={menu.nama_menu}
                                            className="size-11 shrink-0 rounded-xl border border-[#e6ece4] object-cover"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-[#17241b]">
                                                {menu.nama_menu}
                                            </p>
                                            <div className="mt-1 flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    aria-label="Kurangi jumlah"
                                                    onClick={() =>
                                                        updateCartQty(
                                                            menu.menu_id,
                                                            -1,
                                                        )
                                                    }
                                                    className="flex size-6 items-center justify-center rounded-md border border-[#dce4da] bg-[#f7f9f6] text-[#35463b] hover:bg-[#e8f0e6]"
                                                >
                                                    <Minus className="size-3" />
                                                </button>
                                                <span className="min-w-[26px] text-center text-xs font-semibold text-[#17241b]">
                                                    x{qty}
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label="Tambah jumlah"
                                                    onClick={() =>
                                                        updateCartQty(
                                                            menu.menu_id,
                                                            1,
                                                        )
                                                    }
                                                    className="flex size-6 items-center justify-center rounded-md border border-[#dce4da] bg-[#f7f9f6] text-[#35463b] hover:bg-[#e8f0e6]"
                                                >
                                                    <Plus className="size-3" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-[#17241b]">
                                                {formatRupiah(
                                                    Number(menu.harga_jual) *
                                                        qty,
                                                )}
                                            </p>
                                            <button
                                                type="button"
                                                aria-label="Hapus item"
                                                onClick={() =>
                                                    updateCartQty(
                                                        menu.menu_id,
                                                        -qty,
                                                    )
                                                }
                                                className="mt-1 text-[11px] text-[#8c9b91] hover:text-[#d43f3a]"
                                            >
                                                <Trash2 className="ml-auto size-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}

                                {cart.length === 0 && (
                                    <div className="py-10 text-center">
                                        <p className="text-sm font-medium text-[#697a6f]">
                                            Keranjang masih kosong
                                        </p>
                                        <p className="mt-1 text-xs text-[#8b9b90]">
                                            Klik kartu menu atau tombol + untuk
                                            menambahkan pesanan.
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2 border-t border-[#edf1ec] pt-4 text-sm">
                                <div className="flex justify-between text-[#5b6c61]">
                                    <span>Subtotal</span>
                                    <span className="font-medium text-[#1e2d24]">
                                        {formatRupiah(subtotal)}
                                    </span>
                                </div>
                                <div className="flex justify-between text-[#5b6c61]">
                                    <span>Pajak (10%)</span>
                                    <span className="font-medium text-[#1e2d24]">
                                        {formatRupiah(tax)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-t border-[#edf1ec] pt-3">
                                    <span className="text-base font-bold text-[#17241b]">
                                        Total
                                    </span>
                                    <span className="text-lg font-extrabold text-[#142319]">
                                        {formatRupiah(grandTotal)}
                                    </span>
                                </div>
                            </div>

                            <Button
                                type="button"
                                disabled={busy || cart.length === 0}
                                onClick={() => void checkoutOrder()}
                                className="mt-5 h-12 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white shadow-sm hover:bg-[#17462a]"
                            >
                                <CreditCard className="size-4" />
                                {busy ? 'Memproses...' : 'Bayar'}
                            </Button>
                        </aside>
                    </section>
                )}

                {/* ====================================================== */}
                {/* TAB 2: RIWAYAT TRANSAKSI & JADWAL PRODUKSI DAPUR       */}
                {/* ====================================================== */}
                {(activeTab === 'history' || !canCreate) && (
                    <section className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.75fr)]">
                        <div className="frs-panel overflow-hidden">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ec] px-5 py-4">
                                <div className="flex items-center gap-2.5">
                                    <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                        <ClipboardList className="size-4" />
                                    </span>
                                    <div>
                                        <h2 className="text-base font-bold text-[#17241b]">
                                            Daftar Pesanan
                                        </h2>
                                        <p className="text-xs text-[#647569]">
                                            Klik baris pesanan untuk melihat
                                            rincian menu dan porsi
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="relative">
                                        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#738378]" />
                                        <Input
                                            value={orderSearch}
                                            onChange={(e) => {
                                                setOrderSearch(e.target.value);
                                                setOrderPage(1);
                                            }}
                                            placeholder="Cari ID pesanan..."
                                            aria-label="Cari ID pesanan"
                                            className="h-8 w-44 rounded-lg border-[#dce4da] bg-white pl-8 text-xs"
                                        />
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {[
                                            'SEMUA',
                                            'MENUNGGU',
                                            'DIPROSES',
                                            'SELESAI',
                                            'BATAL',
                                        ].map((st) => (
                                            <button
                                                key={st}
                                                type="button"
                                                onClick={() => {
                                                    setStatusFilter(st);
                                                    setOrderPage(1);
                                                }}
                                                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                                                    statusFilter === st
                                                        ? 'bg-[#1f5a37] text-white'
                                                        : 'bg-[#f1f5f0] text-[#4c5d52] hover:bg-[#e5eee3]'
                                                }`}
                                            >
                                                {st}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="divide-y divide-[#edf1ec]">
                                {filteredOrders.map((order) => (
                                    <div
                                        key={order.order_id}
                                        className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-[#fafcfa] ${
                                            selectedOrder?.order_id ===
                                            order.order_id
                                                ? 'bg-[#f3f8f2]'
                                                : ''
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            className="text-left"
                                            onClick={() =>
                                                void openOrder(order)
                                            }
                                        >
                                            <span className="block text-sm font-bold text-[#17241b]">
                                                {order.order_id}
                                            </span>
                                            <span className="text-xs text-[#647569]">
                                                {new Date(
                                                    order.tanggal_waktu,
                                                ).toLocaleString('id-ID')}
                                            </span>
                                        </button>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <span
                                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                    statusStyle[
                                                        order.status_pesanan
                                                    ] ??
                                                    'bg-muted text-muted-foreground'
                                                }`}
                                            >
                                                {order.status_pesanan}
                                            </span>

                                            {order.status_pesanan ===
                                                'MENUNGGU' && (
                                                <>
                                                    {canProcess && (
                                                        <Button
                                                            size="sm"
                                                            onClick={() =>
                                                                void perform(
                                                                    order.order_id,
                                                                    'process',
                                                                )
                                                            }
                                                            className="h-8 rounded-lg bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                                        >
                                                            <CookingPot className="size-3.5" />
                                                            Proses
                                                        </Button>
                                                    )}
                                                    {canCancel && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                void perform(
                                                                    order.order_id,
                                                                    'cancel',
                                                                )
                                                            }
                                                            className="h-8 rounded-lg border-[#dce4da] text-xs text-[#c93b2b] hover:bg-[#fdeceb]"
                                                        >
                                                            <X className="size-3.5" />
                                                            Batal
                                                        </Button>
                                                    )}
                                                </>
                                            )}

                                            {order.status_pesanan ===
                                                'DIPROSES' &&
                                                canProcess && (
                                                    <Button
                                                        size="sm"
                                                        onClick={() =>
                                                            void perform(
                                                                order.order_id,
                                                                'complete',
                                                            )
                                                        }
                                                        className="h-8 rounded-lg bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                                    >
                                                        <Check className="size-3.5" />
                                                        Selesaikan
                                                    </Button>
                                                )}
                                        </div>
                                    </div>
                                ))}

                                {filteredOrders.length === 0 && (
                                    <EmptyState
                                        icon={ShoppingBag}
                                        title="Belum ada pesanan pada filter ini"
                                        description={
                                            statusFilter === 'SEMUA' &&
                                            orderSearch.trim() === ''
                                                ? 'Pesanan yang diinput oleh Kasir akan muncul secara otomatis di daftar ini.'
                                                : 'Tidak ada pesanan yang cocok dengan filter saat ini. Reset filter untuk melihat seluruh pesanan.'
                                        }
                                        action={
                                            (statusFilter !== 'SEMUA' ||
                                                orderSearch.trim() !== '') && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setStatusFilter(
                                                            'SEMUA',
                                                        );
                                                        setOrderSearch('');
                                                        setOrderPage(1);
                                                    }}
                                                    className="h-9 rounded-xl text-xs font-semibold"
                                                >
                                                    Tampilkan Semua Pesanan
                                                </Button>
                                            )
                                        }
                                    />
                                )}
                            </div>

                            {orderTotal > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf1ec] bg-[#fafcfa] px-5 py-3 text-xs text-[#55665b]">
                                    <span>
                                        Menampilkan {orderFrom ?? 0}–
                                        {orderTo ?? 0} dari {orderTotal} pesanan
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={orderPage <= 1}
                                            onClick={() =>
                                                setOrderPage((p) =>
                                                    Math.max(1, p - 1),
                                                )
                                            }
                                            className="h-8 rounded-lg border-[#dce4da] text-xs"
                                        >
                                            Sebelumnya
                                        </Button>
                                        <span className="font-semibold text-[#17241b]">
                                            Halaman {orderPage} /{' '}
                                            {orderLastPage}
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={
                                                orderPage >= orderLastPage
                                            }
                                            onClick={() =>
                                                setOrderPage((p) =>
                                                    Math.min(
                                                        orderLastPage,
                                                        p + 1,
                                                    ),
                                                )
                                            }
                                            className="h-8 rounded-lg border-[#dce4da] text-xs"
                                        >
                                            Berikutnya
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Right: Order Detail Drawer Card */}
                        <aside className="frs-panel h-fit overflow-hidden">
                            <div className="border-b border-[#edf1ec] px-5 py-4">
                                <h2 className="text-base font-bold text-[#17241b]">
                                    Rincian Pesanan
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    {selectedOrder
                                        ? `${selectedOrder.order_id} · Status ${selectedOrder.status_pesanan}`
                                        : 'Pilih pesanan di sebelah kiri'}
                                </p>
                            </div>

                            {selectedOrder ? (
                                <div className="divide-y divide-[#edf1ec]">
                                    {selectedOrder.details.map((detail) => (
                                        <div
                                            key={detail.order_detail_id}
                                            className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm"
                                        >
                                            <div className="flex items-center gap-3">
                                                <img
                                                    src={getMenuImage(
                                                        detail.nama_menu,
                                                    )}
                                                    alt={detail.nama_menu}
                                                    className="size-9 rounded-lg object-cover"
                                                />
                                                <span className="font-semibold text-[#17241b]">
                                                    {detail.nama_menu}
                                                </span>
                                            </div>
                                            <span className="rounded-full bg-[#e8f4e7] px-3 py-1 text-xs font-bold text-[#1f5a37]">
                                                {detail.jumlah_porsi} porsi
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="px-5 py-10 text-center text-sm text-[#6b7c71]">
                                    Klik salah satu pesanan untuk melihat daftar
                                    menu yang dipesan.
                                </div>
                            )}
                        </aside>
                    </section>
                )}
            </main>
        </>
    );
}

OrdersPage.layout = { breadcrumbs: [{ title: 'Pesanan', href: '/orders' }] };
