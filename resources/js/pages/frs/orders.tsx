import { Head, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, ClipboardList, CookingPot, Plus, X } from 'lucide-react';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';

type Menu = { menu_id: string; nama_menu: string; status_aktif: boolean };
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

const statusStyle: Record<string, string> = {
    MENUNGGU: 'bg-amber-50 text-amber-800',
    DIPROSES: 'bg-sky-50 text-sky-800',
    SELESAI: 'bg-emerald-50 text-emerald-800',
    BATAL: 'bg-muted text-muted-foreground',
};

export default function OrdersPage() {
    const { auth } = usePage().props;
    const canProcess =
        auth.user.role === 'KITCHEN_STAFF' || auth.user.role === 'MANAGER';
    const canCancel =
        auth.user.role === 'KASIR' || auth.user.role === 'MANAGER';
    const canCreate =
        auth.user.role === 'KASIR' || auth.user.role === 'MANAGER';
    const [orders, setOrders] = useState<Order[]>([]);
    const [menus, setMenus] = useState<Menu[]>([]);
    const [menuId, setMenuId] = useState('');
    const [portions, setPortions] = useState('1');
    const [selected, setSelected] = useState<OrderView | null>(null);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const [orderData, menuData] = await Promise.all([
                frsApi<PageData<Order>>('/api/orders'),
                frsApi<PageData<Menu>>('/api/menus'),
            ]);
            setOrders(orderData.data);
            setMenus(menuData.data.filter((menu) => menu.status_aktif));
            if (!menuId && menuData.data.length)
                setMenuId(
                    menuData.data.find((menu) => menu.status_aktif)?.menu_id ??
                        '',
                );
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, [menuId]);

    useEffect(() => {
        void load();
    }, [load]);

    async function createOrder(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            const now = new Date();
            await frsApi('/api/orders', {
                method: 'POST',
                body: JSON.stringify({
                    order_id: newFrsId('ORD'),
                    tanggal_waktu: now
                        .toISOString()
                        .slice(0, 19)
                        .replace('T', ' '),
                    details: [
                        {
                            order_detail_id: newFrsId('ODT'),
                            menu_id: menuId,
                            jumlah_porsi: Number(portions),
                        },
                    ],
                }),
            });
            setPortions('1');
            setMessage('Pesanan tersimpan dengan status Menunggu.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function openOrder(order: Order) {
        setError('');
        try {
            setSelected(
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
                `Status pesanan diperbarui menjadi ${response.status_pesanan}.`,
            );
            await load();
            if (selected?.order_id === orderId) await openOrder(response);
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    return (
        <>
            <Head title="Pesanan" />
            <main className="space-y-7 p-4 md:p-8">
                <PageHeading
                    eyebrow="PENJUALAN"
                    title="Pesanan"
                    description="Catat pesanan, cek kesiapan bahan, dan ikuti status proses dari dapur."
                />
                <Notice message={message} />
                <Notice message={error} tone="error" />
                <section className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,.7fr)]">
                    <div className="overflow-hidden rounded-2xl border bg-card">
                        <div className="flex items-center gap-3 border-b p-5">
                            <ClipboardList className="size-5 text-emerald-700" />
                            <div>
                                <h2 className="font-semibold">
                                    Pesanan terbaru
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Pilih baris untuk melihat menu dan jumlah
                                    porsi.
                                </p>
                            </div>
                        </div>
                        <div className="divide-y">
                            {orders.map((order) => (
                                <div
                                    key={order.order_id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                                >
                                    <button
                                        className="text-left"
                                        onClick={() => void openOrder(order)}
                                    >
                                        <span className="block font-medium">
                                            {order.order_id}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {new Date(
                                                order.tanggal_waktu,
                                            ).toLocaleString('id-ID')}
                                        </span>
                                    </button>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle[order.status_pesanan] ?? 'bg-muted text-muted-foreground'}`}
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
                                                    >
                                                        <CookingPot className="size-4" />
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
                                                    >
                                                        <X className="size-4" />
                                                        Batal
                                                    </Button>
                                                )}
                                            </>
                                        )}
                                        {order.status_pesanan === 'DIPROSES' &&
                                            canProcess && (
                                                <Button
                                                    size="sm"
                                                    onClick={() =>
                                                        void perform(
                                                            order.order_id,
                                                            'complete',
                                                        )
                                                    }
                                                >
                                                    <Check className="size-4" />
                                                    Selesaikan
                                                </Button>
                                            )}
                                    </div>
                                </div>
                            ))}
                            {orders.length === 0 && (
                                <p className="p-8 text-center text-sm text-muted-foreground">
                                    Belum ada pesanan.
                                </p>
                            )}
                        </div>
                    </div>
                    {canCreate ? (
                        <form
                            onSubmit={createOrder}
                            className="h-fit rounded-2xl border bg-card p-5"
                        >
                            <div className="mb-5 flex items-center gap-3">
                                <span className="rounded-xl bg-emerald-50 p-2 text-emerald-800">
                                    <Plus className="size-5" />
                                </span>
                                <div>
                                    <h2 className="font-semibold">
                                        Pesanan baru
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        Pilih satu menu; detail tambahan
                                        tersedia lewat endpoint.
                                    </p>
                                </div>
                            </div>
                            <label className="mb-4 block space-y-1.5 text-sm font-medium">
                                Menu
                                <select
                                    required
                                    className="h-10 w-full rounded-md border bg-background px-3"
                                    value={menuId}
                                    onChange={(event) =>
                                        setMenuId(event.target.value)
                                    }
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
                            <label className="mb-5 block space-y-1.5 text-sm font-medium">
                                Jumlah porsi
                                <Input
                                    required
                                    min="1"
                                    step="1"
                                    type="number"
                                    value={portions}
                                    onChange={(event) =>
                                        setPortions(event.target.value)
                                    }
                                />
                            </label>
                            <Button
                                disabled={busy || !menus.length}
                                className="w-full"
                            >
                                {busy ? 'Menyimpan...' : 'Buat pesanan'}
                            </Button>
                        </form>
                    ) : (
                        <div className="h-fit rounded-2xl border bg-muted/30 p-5">
                            <h2 className="font-semibold">Pembuatan pesanan</h2>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Kasir atau manager dapat membuat pesanan baru.
                            </p>
                        </div>
                    )}
                </section>
                {selected && (
                    <section className="rounded-2xl border bg-card">
                        <div className="border-b p-5">
                            <h2 className="font-semibold">
                                Rincian · {selected.order_id}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Status: {selected.status_pesanan}
                            </p>
                        </div>
                        <div className="divide-y">
                            {selected.details.map((detail) => (
                                <div
                                    key={detail.order_detail_id}
                                    className="flex justify-between px-5 py-3 text-sm"
                                >
                                    <span>{detail.nama_menu}</span>
                                    <span className="font-medium">
                                        {detail.jumlah_porsi} porsi
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </main>
        </>
    );
}

OrdersPage.layout = { breadcrumbs: [{ title: 'Pesanan', href: '/orders' }] };
