import { Link, usePage } from '@inertiajs/react';
import {
    Boxes,
    ClipboardList,
    LayoutGrid,
    LineChart,
    ShoppingBasket,
    Utensils,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import type { NavItem } from '@/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
    },
    { title: 'Menu dan resep', href: '/menus', icon: Utensils },
    { title: 'Pesanan', href: '/orders', icon: ClipboardList },
    { title: 'Persediaan', href: '/inventory', icon: Boxes },
    { title: 'Pembelian', href: '/purchasing', icon: ShoppingBasket },
    { title: 'Prediksi', href: '/forecasts', icon: LineChart },
];

export function AppSidebar() {
    const { auth } = usePage().props;
    const role = auth.user.role ?? 'KASIR';
    const allowedItems = mainNavItems.filter((item) => {
        if (item.href === '/inventory')
            return ['KITCHEN_STAFF', 'PURCHASING_STAFF', 'MANAGER'].includes(
                role,
            );
        if (item.href === '/purchasing' || item.href === '/forecasts')
            return ['PURCHASING_STAFF', 'MANAGER'].includes(role);

        return true;
    });

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={allowedItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
