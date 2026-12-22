export type MenuCategory = 'Makanan' | 'Minuman' | 'Snack';

const MENU_IMAGE_POOL = [
    '/images/menu-nasi-ayam.jpg',
    '/images/menu-beef-teriyaki.jpg',
    '/images/menu-pasta-carbonara.jpg',
    '/images/menu-chicken-katsu.jpg',
    '/images/menu-caesar-salad.jpg',
    '/images/menu-matcha-latte.jpg',
];

function hashText(input: string): number {
    let hash = 0;
    for (let i = 0; i < input.length; i += 1) {
        hash = (hash * 31 + input.charCodeAt(i)) % 100000;
    }
    return Math.abs(hash);
}

export function getMenuImage(name: string): string {
    const lower = name.toLowerCase();
    if (
        lower.includes('matcha') ||
        lower.includes('latte') ||
        lower.includes('teh') ||
        lower.includes('kopi') ||
        lower.includes('tea') ||
        lower.includes('coffee') ||
        lower.includes('es ') ||
        lower.includes('jus') ||
        lower.includes('drink') ||
        lower.includes('soda')
    ) {
        return '/images/menu-matcha-latte.jpg';
    }
    if (
        lower.includes('salad') ||
        lower.includes('caesar') ||
        lower.includes('sayur') ||
        lower.includes('gado')
    ) {
        return '/images/menu-caesar-salad.jpg';
    }
    if (
        lower.includes('pasta') ||
        lower.includes('carbonara') ||
        lower.includes('spaghetti') ||
        lower.includes('mie') ||
        lower.includes('bakmi') ||
        lower.includes('noodle')
    ) {
        return '/images/menu-pasta-carbonara.jpg';
    }
    if (
        lower.includes('katsu') ||
        lower.includes('crispy') ||
        lower.includes('goreng') ||
        lower.includes('geprek') ||
        lower.includes('nugget')
    ) {
        return '/images/menu-chicken-katsu.jpg';
    }
    if (
        lower.includes('beef') ||
        lower.includes('sapi') ||
        lower.includes('teriyaki') ||
        lower.includes('steak') ||
        lower.includes('rendang') ||
        lower.includes('daging')
    ) {
        return '/images/menu-beef-teriyaki.jpg';
    }
    if (
        lower.includes('nasi') ||
        lower.includes('ayam') ||
        lower.includes('chicken') ||
        lower.includes('rice')
    ) {
        return '/images/menu-nasi-ayam.jpg';
    }

    return MENU_IMAGE_POOL[hashText(name) % MENU_IMAGE_POOL.length];
}

export function inferMenuCategory(name: string): MenuCategory {
    const lower = name.toLowerCase();
    if (
        /(latte|matcha|tea|teh|kopi|coffee|jus|juice|soda|milk|susu|air|es |iced|drink|minum|smoothie|chocolate|coklat)/.test(
            lower,
        )
    ) {
        return 'Minuman';
    }
    if (
        /(salad|fries|kentang|toast|roti|cake|snack|nugget|dimsum|pisang|risol|tahu|tempe|keripik|waffle|dessert|puding|kue)/.test(
            lower,
        )
    ) {
        return 'Snack';
    }
    return 'Makanan';
}

export function getIngredientVisual(name: string): {
    emoji: string;
    bg: string;
} {
    const lower = name.toLowerCase();
    if (lower.includes('ayam') || lower.includes('chicken')) {
        return { emoji: '🍗', bg: 'bg-amber-50' };
    }
    if (
        lower.includes('sapi') ||
        lower.includes('beef') ||
        lower.includes('daging')
    ) {
        return { emoji: '🥩', bg: 'bg-rose-50' };
    }
    if (
        lower.includes('beras') ||
        lower.includes('nasi') ||
        lower.includes('tepung') ||
        lower.includes('pasta')
    ) {
        return { emoji: '🌾', bg: 'bg-stone-100' };
    }
    if (
        lower.includes('selada') ||
        lower.includes('bayam') ||
        lower.includes('sayur') ||
        lower.includes('kubis') ||
        lower.includes('brokoli') ||
        lower.includes('daun')
    ) {
        return { emoji: '🥬', bg: 'bg-emerald-50' };
    }
    if (
        lower.includes('tomat') ||
        lower.includes('cabai') ||
        lower.includes('saus')
    ) {
        return { emoji: '🍅', bg: 'bg-red-50' };
    }
    if (
        lower.includes('susu') ||
        lower.includes('milk') ||
        lower.includes('krim') ||
        lower.includes('cream')
    ) {
        return { emoji: '🥛', bg: 'bg-sky-50' };
    }
    if (
        lower.includes('keju') ||
        lower.includes('cheese') ||
        lower.includes('mentega') ||
        lower.includes('butter')
    ) {
        return { emoji: '🧀', bg: 'bg-yellow-50' };
    }
    if (lower.includes('telur') || lower.includes('egg')) {
        return { emoji: '🥚', bg: 'bg-orange-50' };
    }
    if (
        lower.includes('ikan') ||
        lower.includes('salmon') ||
        lower.includes('udang')
    ) {
        return { emoji: '🐟', bg: 'bg-cyan-50' };
    }
    if (
        lower.includes('minyak') ||
        lower.includes('kecap') ||
        lower.includes('bumbu')
    ) {
        return { emoji: '🫙', bg: 'bg-amber-50' };
    }
    if (
        lower.includes('matcha') ||
        lower.includes('teh') ||
        lower.includes('kopi')
    ) {
        return { emoji: '🍵', bg: 'bg-lime-50' };
    }
    return { emoji: '🥗', bg: 'bg-[#ebf3e8]' };
}

export function formatRupiah(amount: number | string): string {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(amount || 0));
}

export function formatIdNumber(
    value: number | string,
    maximumFractionDigits = 1,
): string {
    return new Intl.NumberFormat('id-ID', { maximumFractionDigits }).format(
        Number(value || 0),
    );
}

export function formatIdDate(value: string): string {
    const normalized = value.length === 10 ? `${value}T00:00:00` : value;
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(normalized));
}

export function daysUntil(dateString: string): number {
    const target = new Date(
        dateString.length === 10 ? `${dateString}T00:00:00` : dateString,
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

export const ROLE_META: Record<
    string,
    { label: string; shortLabel: string; description: string }
> = {
    KASIR: {
        label: 'Kasir',
        shortLabel: 'Kasir',
        description: 'Input pesanan pelanggan dan proses transaksi',
    },
    MANAGER: {
        label: 'Manager',
        shortLabel: 'Manager',
        description:
            'Ringkasan operasional dan performa pengurangan food waste',
    },
    PURCHASING_STAFF: {
        label: 'Purchasing Staff',
        shortLabel: 'Purchasing Staff',
        description:
            'Rencana pembelian bahan baku berdasarkan prediksi kebutuhan',
    },
    KITCHEN_STAFF: {
        label: 'Kitchen Staff',
        shortLabel: 'Kitchen Staff',
        description: 'Manajemen bahan, produksi, dan pencatatan food waste',
    },
};
