import { Head, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BadgePlus, ChefHat, CircleCheck, Search } from 'lucide-react';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';

type Menu = {
    menu_id: string;
    nama_menu: string;
    harga_jual: string;
    status_aktif: boolean;
};
type Ingredient = { ingredient_id: string; nama_bahan: string; satuan: string };
type Recipe = {
    recipe_detail_id: string;
    ingredient_id: string;
    nama_bahan: string;
    jumlah_per_porsi: string;
    satuan: string;
};
type PageData<T> = { data: T[] };

const rupiah = (amount: string | number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(amount));

export default function MenusPage() {
    const { auth } = usePage().props;
    const canManage = auth.user.role === 'MANAGER';
    const [menus, setMenus] = useState<Menu[]>([]);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [selected, setSelected] = useState<Menu | null>(null);
    const [name, setName] = useState('');
    const [price, setPrice] = useState('');
    const [ingredientId, setIngredientId] = useState('');
    const [quantity, setQuantity] = useState('');
    const [query, setQuery] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const [menuResponse, ingredientResponse] = await Promise.all([
                frsApi<PageData<Menu>>('/api/menus'),
                frsApi<PageData<Ingredient>>('/api/ingredients'),
            ]);
            setMenus(menuResponse.data);
            setIngredients(ingredientResponse.data);
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function createMenu(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await frsApi('/api/menus', {
                method: 'POST',
                body: JSON.stringify({
                    menu_id: newFrsId('MNU'),
                    nama_menu: name,
                    harga_jual: Number(price),
                    status_aktif: true,
                }),
            });
            setName('');
            setPrice('');
            setMessage('Menu berhasil ditambahkan.');
            await load();
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function showRecipes(menu: Menu) {
        setSelected(menu);
        setError('');
        try {
            setRecipes(
                await frsApi<Recipe[]>(`/api/menus/${menu.menu_id}/recipes`),
            );
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    async function addRecipe(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!selected) return;
        setBusy(true);
        setError('');
        try {
            await frsApi(`/api/menus/${selected.menu_id}/recipes`, {
                method: 'POST',
                body: JSON.stringify({
                    recipe_detail_id: newFrsId('RCD', false),
                    ingredient_id: ingredientId,
                    jumlah_per_porsi: Number(quantity),
                }),
            });
            setQuantity('');
            setMessage('Bahan berhasil ditambahkan ke resep.');
            await showRecipes(selected);
        } catch (reason) {
            setError(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    }

    async function toggleActive(menu: Menu) {
        setError('');
        try {
            await frsApi(`/api/menus/${menu.menu_id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status_aktif: !menu.status_aktif }),
            });
            setMessage(
                menu.status_aktif ? 'Menu dinonaktifkan.' : 'Menu diaktifkan.',
            );
            await load();
            if (selected?.menu_id === menu.menu_id)
                setSelected({ ...menu, status_aktif: !menu.status_aktif });
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    const filtered = menus.filter((menu) =>
        menu.nama_menu.toLowerCase().includes(query.toLowerCase()),
    );

    return (
        <>
            <Head title="Menu dan resep" />
            <main className="space-y-7 p-4 md:p-8">
                <PageHeading
                    eyebrow="KATALOG RESTORAN"
                    title="Menu dan resep"
                    description="Atur menu yang dijual dan takaran bahan baku untuk setiap porsi."
                />
                <Notice message={message} />{' '}
                <Notice message={error} tone="error" />
                <section className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,.8fr)]">
                    <div className="overflow-hidden rounded-2xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
                            <div>
                                <h2 className="font-semibold">Daftar menu</h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {menus.length} menu tercatat
                                </p>
                            </div>
                            <label className="relative w-full sm:w-64">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    className="pl-9"
                                    value={query}
                                    onChange={(event) =>
                                        setQuery(event.target.value)
                                    }
                                    placeholder="Cari menu..."
                                />
                            </label>
                        </div>
                        <div className="divide-y">
                            {filtered.map((menu) => (
                                <div
                                    key={menu.menu_id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                                >
                                    <button
                                        className="min-w-0 text-left"
                                        onClick={() => void showRecipes(menu)}
                                    >
                                        <span className="block truncate font-medium">
                                            {menu.nama_menu}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {menu.menu_id} ·{' '}
                                            {rupiah(menu.harga_jual)}
                                        </span>
                                    </button>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${menu.status_aktif ? 'bg-emerald-50 text-emerald-800' : 'bg-muted text-muted-foreground'}`}
                                        >
                                            {menu.status_aktif
                                                ? 'Aktif'
                                                : 'Nonaktif'}
                                        </span>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                void showRecipes(menu)
                                            }
                                        >
                                            Lihat resep
                                        </Button>
                                        {canManage && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                    void toggleActive(menu)
                                                }
                                            >
                                                {menu.status_aktif
                                                    ? 'Nonaktifkan'
                                                    : 'Aktifkan'}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                            {filtered.length === 0 && (
                                <p className="p-8 text-center text-sm text-muted-foreground">
                                    Belum ada menu yang cocok.
                                </p>
                            )}
                        </div>
                    </div>
                    {canManage ? (
                        <form
                            onSubmit={createMenu}
                            className="h-fit rounded-2xl border bg-card p-5"
                        >
                            <div className="mb-5 flex items-center gap-3">
                                <span className="rounded-xl bg-emerald-50 p-2 text-emerald-800">
                                    <BadgePlus className="size-5" />
                                </span>
                                <div>
                                    <h2 className="font-semibold">
                                        Tambah menu
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        ID dibuat otomatis sesuai prefix MNU.
                                    </p>
                                </div>
                            </div>
                            <label className="mb-4 block space-y-1.5 text-sm font-medium">
                                Nama menu
                                <Input
                                    required
                                    maxLength={100}
                                    value={name}
                                    onChange={(event) =>
                                        setName(event.target.value)
                                    }
                                    placeholder="Contoh: Nasi ayam bakar"
                                />
                            </label>
                            <label className="mb-5 block space-y-1.5 text-sm font-medium">
                                Harga jual (Rp)
                                <Input
                                    required
                                    min="0"
                                    step="100"
                                    type="number"
                                    value={price}
                                    onChange={(event) =>
                                        setPrice(event.target.value)
                                    }
                                    placeholder="35000"
                                />
                            </label>
                            <Button disabled={busy} className="w-full">
                                {busy ? 'Menyimpan...' : 'Simpan menu'}
                            </Button>
                        </form>
                    ) : (
                        <div className="h-fit rounded-2xl border bg-muted/30 p-5">
                            <h2 className="font-semibold">Kelola menu</h2>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Hanya manager yang dapat menambah atau mengubah
                                menu.
                            </p>
                        </div>
                    )}
                </section>
                <section className="rounded-2xl border bg-card">
                    <div className="flex items-center gap-3 border-b p-5">
                        <ChefHat className="size-5 text-emerald-700" />
                        <div>
                            <h2 className="font-semibold">
                                Rincian resep
                                {selected ? ` · ${selected.nama_menu}` : ''}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Bahan dan jumlah yang dipakai untuk satu porsi.
                            </p>
                        </div>
                    </div>
                    {selected ? (
                        <>
                            <div className="divide-y">
                                {recipes.map((recipe) => (
                                    <div
                                        key={recipe.recipe_detail_id}
                                        className="flex justify-between px-5 py-3 text-sm"
                                    >
                                        <span>{recipe.nama_bahan}</span>
                                        <span className="font-medium">
                                            {recipe.jumlah_per_porsi}{' '}
                                            {recipe.satuan}
                                        </span>
                                    </div>
                                ))}
                                {recipes.length === 0 && (
                                    <p className="p-5 text-sm text-muted-foreground">
                                        Resep ini belum memiliki rincian.
                                    </p>
                                )}
                            </div>
                            {canManage && (
                                <form
                                    onSubmit={addRecipe}
                                    className="grid gap-3 border-t p-5 sm:grid-cols-[1fr_1fr_auto]"
                                >
                                    <label className="space-y-1.5 text-sm font-medium">
                                        Bahan
                                        <select
                                            required
                                            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                                            value={ingredientId}
                                            onChange={(event) =>
                                                setIngredientId(
                                                    event.target.value,
                                                )
                                            }
                                        >
                                            <option value="">
                                                Pilih bahan
                                            </option>
                                            {ingredients.map((ingredient) => (
                                                <option
                                                    key={
                                                        ingredient.ingredient_id
                                                    }
                                                    value={
                                                        ingredient.ingredient_id
                                                    }
                                                >
                                                    {ingredient.nama_bahan} (
                                                    {ingredient.satuan})
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="space-y-1.5 text-sm font-medium">
                                        Jumlah per porsi
                                        <Input
                                            required
                                            min="0.0001"
                                            step="0.0001"
                                            type="number"
                                            value={quantity}
                                            onChange={(event) =>
                                                setQuantity(event.target.value)
                                            }
                                        />
                                    </label>
                                    <Button
                                        disabled={busy}
                                        className="self-end"
                                    >
                                        <CircleCheck className="size-4" />
                                        Tambah bahan
                                    </Button>
                                </form>
                            )}
                        </>
                    ) : (
                        <p className="p-6 text-sm text-muted-foreground">
                            Pilih menu untuk melihat dan mengubah resepnya.
                        </p>
                    )}
                </section>
            </main>
        </>
    );
}

MenusPage.layout = { breadcrumbs: [{ title: 'Menu', href: '/menus' }] };
