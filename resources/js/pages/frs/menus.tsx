import { Head, usePage } from '@inertiajs/react';
import { BadgePlus, ChefHat, CircleCheck, Plus, Search, X } from 'lucide-react';
import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    type FormEvent,
} from 'react';
import { EmptyState } from '@/components/frs/empty-state';
import { Notice } from '@/components/frs/notice';
import { PageHeading } from '@/components/frs/page-heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, frsApi, newFrsId } from '@/lib/frs-api';
import {
    formatIdNumber,
    formatRupiah,
    getIngredientVisual,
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

type Ingredient = { ingredient_id: string; nama_bahan: string; satuan: string };

type Recipe = {
    recipe_detail_id: string;
    ingredient_id: string;
    nama_bahan: string;
    jumlah_per_porsi: string;
    satuan: string;
};

type PageData<T> = { data: T[] };

const CATEGORIES: Array<'Semua' | MenuCategory> = [
    'Semua',
    'Makanan',
    'Minuman',
    'Snack',
];

export default function MenusPage() {
    const { auth } = usePage().props;
    const canManage = auth.user.role === 'MANAGER';

    const [menus, setMenus] = useState<Menu[]>([]);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [selected, setSelected] = useState<Menu | null>(null);
    const [showCreateForm, setShowCreateForm] = useState(false);

    const [name, setName] = useState('');
    const [price, setPrice] = useState('');
    const [ingredientId, setIngredientId] = useState('');
    const [quantity, setQuantity] = useState('');
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<'Semua' | MenuCategory>('Semua');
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
            setShowCreateForm(false);
            setMessage('Menu baru berhasil ditambahkan ke katalog.');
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
            setMessage('Takaran bahan berhasil ditambahkan ke resep.');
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
                menu.status_aktif
                    ? `Menu ${menu.nama_menu} dinonaktifkan.`
                    : `Menu ${menu.nama_menu} diaktifkan.`,
            );
            await load();
            if (selected?.menu_id === menu.menu_id) {
                setSelected({ ...menu, status_aktif: !menu.status_aktif });
            }
        } catch (reason) {
            setError(errorMessage(reason));
        }
    }

    const filtered = useMemo(
        () =>
            menus.filter((menu) => {
                const matchesSearch = menu.nama_menu
                    .toLowerCase()
                    .includes(query.toLowerCase());
                const matchesCat =
                    category === 'Semua' ||
                    inferMenuCategory(menu.nama_menu) === category;
                return matchesSearch && matchesCat;
            }),
        [menus, query, category],
    );

    return (
        <>
            <Head title="Resep & Menu" />
            <main className="frs-page space-y-6 p-5 md:p-7">
                <PageHeading
                    title="Resep & Menu"
                    description="Kelola katalog menu restoran beserta takaran bahan baku per porsi"
                    action={
                        canManage &&
                        menus.length > 0 && (
                            <Button
                                type="button"
                                onClick={() =>
                                    setShowCreateForm((prev) => !prev)
                                }
                                className="h-10 rounded-xl bg-[#1f5a37] px-4 text-xs font-semibold text-white hover:bg-[#17462a]"
                            >
                                <Plus className="size-4" />
                                Tambah Menu
                            </Button>
                        )
                    }
                />

                <Notice message={message} />
                <Notice message={error} tone="error" />

                {showCreateForm && canManage && (
                    <form onSubmit={createMenu} className="frs-panel p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                    <BadgePlus className="size-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-bold text-[#17241b]">
                                        Tambah Menu Baru
                                    </h2>
                                    <p className="text-xs text-[#647569]">
                                        ID MNU dibuat otomatis
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowCreateForm(false)}
                                className="rounded-lg p-1.5 text-[#6b7c71] hover:bg-[#eef2ec]"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <div className="grid gap-3.5 sm:grid-cols-3">
                            <label className="space-y-1.5 text-xs font-semibold text-[#334439]">
                                Nama Menu
                                <Input
                                    required
                                    maxLength={100}
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Contoh: Nasi Ayam"
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                            </label>
                            <label className="space-y-1.5 text-xs font-semibold text-[#334439]">
                                Harga Jual (Rp)
                                <Input
                                    required
                                    min="0"
                                    step="100"
                                    type="number"
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    placeholder="35000"
                                    className="h-10 rounded-xl border-[#dce4da]"
                                />
                            </label>
                            <div className="flex items-end">
                                <Button
                                    type="submit"
                                    disabled={busy}
                                    className="h-10 w-full rounded-xl bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                >
                                    {busy ? 'Menyimpan...' : 'Simpan Menu'}
                                </Button>
                            </div>
                        </div>
                    </form>
                )}

                <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(340px,0.85fr)]">
                    {/* Left: Visual Menu Catalog */}
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="relative min-w-[220px] flex-1">
                                <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#738378]" />
                                <Input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Cari menu..."
                                    className="h-10 rounded-xl border-[#dce4da] bg-white pl-11 text-sm"
                                />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {CATEGORIES.map((cat) => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setCategory(cat)}
                                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                            category === cat
                                                ? 'bg-[#1f5a37] text-white'
                                                : 'border border-[#dce4da] bg-white text-[#415347] hover:bg-[#ebf2e9]'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {filtered.map((menu) => {
                                const isSelected =
                                    selected?.menu_id === menu.menu_id;
                                return (
                                    <article
                                        key={menu.menu_id}
                                        onClick={() => void showRecipes(menu)}
                                        className={`frs-panel cursor-pointer overflow-hidden p-2.5 transition hover:-translate-y-0.5 ${
                                            isSelected
                                                ? 'border-[#1f5a37] ring-2 ring-[#1f5a37]/20'
                                                : 'hover:border-[#bdd4b9]'
                                        }`}
                                    >
                                        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#eef2ec]">
                                            <img
                                                src={getMenuImage(
                                                    menu.nama_menu,
                                                )}
                                                alt={menu.nama_menu}
                                                className={`size-full object-cover ${
                                                    menu.status_aktif
                                                        ? ''
                                                        : 'opacity-50 grayscale'
                                                }`}
                                            />
                                            <span
                                                className={`absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                    menu.status_aktif
                                                        ? 'bg-[#e8f4e7]/95 text-[#1f5a37]'
                                                        : 'bg-white/90 text-[#647569]'
                                                }`}
                                            >
                                                {menu.status_aktif
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </span>
                                        </div>

                                        <div className="mt-3 px-1">
                                            <h3 className="truncate text-sm font-bold text-[#17241b]">
                                                {menu.nama_menu}
                                            </h3>
                                            <div className="mt-1 flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-[#55665b]">
                                                    {formatRupiah(
                                                        menu.harga_jual,
                                                    )}
                                                </span>
                                                <span className="text-[11px] text-[#7c8c81]">
                                                    {menu.menu_id}
                                                </span>
                                            </div>

                                            <div className="mt-3 flex items-center gap-1.5 border-t border-[#f0f3ef] pt-2.5">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        void showRecipes(menu);
                                                    }}
                                                    className="h-8 flex-1 rounded-lg border-[#dce4da] text-xs font-semibold text-[#1f5a37] hover:bg-[#ebf3e9]"
                                                >
                                                    Lihat Resep
                                                </Button>
                                                {canManage && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            void toggleActive(
                                                                menu,
                                                            );
                                                        }}
                                                        className="h-8 rounded-lg px-2.5 text-xs text-[#5d6e63]"
                                                    >
                                                        {menu.status_aktif
                                                            ? 'Nonaktifkan'
                                                            : 'Aktifkan'}
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}

                            {filtered.length === 0 && (
                                <div className="frs-panel col-span-full">
                                    <EmptyState
                                        icon={ChefHat}
                                        title={
                                            menus.length === 0
                                                ? 'Belum ada menu yang terdaftar'
                                                : 'Tidak ada menu yang cocok dengan filter'
                                        }
                                        description={
                                            menus.length === 0
                                                ? 'Tambahkan menu restoran terlebih dahulu agar dapat digunakan pada transaksi kasir dan prediksi permintaan.'
                                                : 'Coba ubah kata kunci pencarian atau pilih kategori "Semua" untuk melihat seluruh menu.'
                                        }
                                        action={
                                            menus.length === 0 ? (
                                                canManage && (
                                                    <Button
                                                        type="button"
                                                        onClick={() =>
                                                            setShowCreateForm(
                                                                true,
                                                            )
                                                        }
                                                        className="h-10 rounded-xl bg-[#1f5a37] px-4 text-xs font-semibold text-white hover:bg-[#17462a]"
                                                    >
                                                        <Plus className="size-4" />
                                                        Tambah Menu Pertama
                                                    </Button>
                                                )
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setQuery('');
                                                        setCategory('Semua');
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

                    {/* Right: Recipe Detail & Editor */}
                    <aside className="frs-panel sticky top-6 overflow-hidden">
                        <div className="flex items-center gap-3 border-b border-[#edf1ec] px-5 py-4">
                            <span className="flex size-9 items-center justify-center rounded-xl bg-[#e8f4e7] text-[#1f5a37]">
                                <ChefHat className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="truncate text-base font-bold text-[#17241b]">
                                    {selected
                                        ? `Resep · ${selected.nama_menu}`
                                        : 'Rincian Resep'}
                                </h2>
                                <p className="text-xs text-[#647569]">
                                    Takaran bahan baku untuk 1 porsi menu
                                </p>
                            </div>
                        </div>

                        {selected ? (
                            <>
                                <div className="divide-y divide-[#edf1ec]">
                                    {recipes.map((recipe) => {
                                        const visual = getIngredientVisual(
                                            recipe.nama_bahan,
                                        );
                                        return (
                                            <div
                                                key={recipe.recipe_detail_id}
                                                className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <span
                                                        className={`flex size-8 items-center justify-center rounded-lg text-sm ${visual.bg}`}
                                                    >
                                                        {visual.emoji}
                                                    </span>
                                                    <span className="font-medium text-[#17241b]">
                                                        {recipe.nama_bahan}
                                                    </span>
                                                </div>
                                                <span className="font-bold text-[#1f5a37]">
                                                    {formatIdNumber(
                                                        recipe.jumlah_per_porsi,
                                                        3,
                                                    )}{' '}
                                                    {recipe.satuan}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    {recipes.length === 0 && (
                                        <p className="p-6 text-center text-sm text-[#6b7c71]">
                                            Resep menu ini belum memiliki
                                            rincian bahan baku.
                                        </p>
                                    )}
                                </div>

                                {canManage && (
                                    <form
                                        onSubmit={addRecipe}
                                        className="space-y-3 border-t border-[#edf1ec] bg-[#fafcfa] p-5"
                                    >
                                        <p className="text-xs font-bold tracking-wide text-[#425448] uppercase">
                                            Tambah Bahan ke Resep
                                        </p>
                                        <label className="block space-y-1 text-xs font-semibold text-[#334439]">
                                            Bahan Baku
                                            <select
                                                required
                                                className="frs-select"
                                                value={ingredientId}
                                                onChange={(e) =>
                                                    setIngredientId(
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    Pilih bahan
                                                </option>
                                                {ingredients.map((item) => (
                                                    <option
                                                        key={item.ingredient_id}
                                                        value={
                                                            item.ingredient_id
                                                        }
                                                    >
                                                        {item.nama_bahan} (
                                                        {item.satuan})
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="block space-y-1 text-xs font-semibold text-[#334439]">
                                            Takaran per Porsi
                                            <Input
                                                required
                                                min="0.0001"
                                                step="0.0001"
                                                type="number"
                                                placeholder="0.25"
                                                value={quantity}
                                                onChange={(e) =>
                                                    setQuantity(e.target.value)
                                                }
                                                className="h-10 rounded-xl border-[#dce4da] bg-white"
                                            />
                                        </label>
                                        <Button
                                            type="submit"
                                            disabled={busy}
                                            className="h-10 w-full rounded-xl bg-[#1f5a37] text-xs font-semibold text-white hover:bg-[#17462a]"
                                        >
                                            <CircleCheck className="size-4" />
                                            Tambah ke Resep
                                        </Button>
                                    </form>
                                )}
                            </>
                        ) : (
                            <p className="px-5 py-12 text-center text-sm text-[#6b7c71]">
                                Pilih kartu menu di sebelah kiri untuk melihat
                                rincian takaran resepnya.
                            </p>
                        )}
                    </aside>
                </section>
            </main>
        </>
    );
}

MenusPage.layout = { breadcrumbs: [{ title: 'Resep & Menu', href: '/menus' }] };
