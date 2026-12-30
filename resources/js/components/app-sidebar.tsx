import { Link, usePage } from '@inertiajs/react';
import {
    Bell,
    Boxes,
    CalendarClock,
    ClipboardList,
    FileBarChart2,
    LayoutGrid,
    PackageCheck,
    ReceiptText,
    ShoppingCart,
    Store,
    Trash2,
    TrendingUp,
    Truck,
    Users,
    UtensilsCrossed,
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
    useSidebar,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { auth } = usePage().props;
    const { state } = useSidebar();
    const role = auth.user.role ?? 'KASIR';

    const mainNavItems: NavItem[] =
        role === 'KASIR'
            ? [
                  { title: 'Dashboard', href: dashboard(), icon: LayoutGrid },
                  {
                      title: 'Input Pesanan (POS)',
                      href: '/orders',
                      icon: Store,
                  },
                  {
                      title: 'Daftar & Pembatalan',
                      href: '/orders?tab=history',
                      icon: ReceiptText,
                  },
              ]
            : role === 'KITCHEN_STAFF'
              ? [
                    { title: 'Dashboard', href: dashboard(), icon: LayoutGrid },
                    {
                        title: 'Manajemen Pesanan',
                        href: '/orders',
                        icon: CalendarClock,
                    },
                    {
                        title: 'Stok & Kedaluwarsa',
                        href: '/inventory',
                        icon: Boxes,
                    },
                    {
                        title: 'Lapor Bahan Rusak',
                        href: '/inventory?tab=waste',
                        icon: Trash2,
                    },
                ]
              : role === 'PURCHASING_STAFF'
                ? [
                      {
                          title: 'Dashboard',
                          href: dashboard(),
                          icon: LayoutGrid,
                      },
                      {
                          title: 'Rencana Disetujui',
                          href: '/purchasing?tab=plans',
                          icon: ClipboardList,
                      },
                      {
                          title: 'Purchase Order',
                          href: '/purchasing?tab=purchases',
                          icon: ShoppingCart,
                      },
                      {
                          title: 'Penerimaan Barang',
                          href: '/inventory',
                          icon: PackageCheck,
                      },
                      {
                          title: 'Manajemen Supplier',
                          href: '/purchasing?tab=suppliers',
                          icon: Truck,
                      },
                  ]
                : [
                      {
                          title: 'Dashboard',
                          href: dashboard(),
                          icon: LayoutGrid,
                      },
                      {
                          title: 'Laporan',
                          href: '/dashboard?tab=reports',
                          icon: FileBarChart2,
                      },
                      {
                          title: 'Prediksi Menu',
                          href: '/forecasts',
                          icon: TrendingUp,
                      },
                      {
                          title: 'Rencana Pembelian',
                          href: '/purchasing',
                          icon: ClipboardList,
                      },
                      {
                          title: 'Master Bahan Baku',
                          href: '/inventory?tab=master',
                          icon: Boxes,
                      },
                      {
                          title: 'Menu & Resep',
                          href: '/menus',
                          icon: UtensilsCrossed,
                      },
                      {
                          title: 'Manajemen Pengguna',
                          href: '/dashboard?tab=users',
                          icon: Users,
                      },
                      {
                          title: 'Notifikasi',
                          href: '/dashboard?tab=notifications',
                          icon: Bell,
                      },
                  ];

    return (
        <Sidebar
            collapsible="icon"
            variant="inset"
            className="border-r border-[#e5ebe3] bg-[#f7f8f5]"
        >
            <SidebarHeader className="px-3 pt-4 pb-2">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="h-auto px-2 py-1.5 hover:bg-transparent"
                        >
                            <Link
                                href={
                                    role === 'KASIR' ? '/orders' : dashboard()
                                }
                                prefetch
                            >
                                <AppLogo compact={state === 'collapsed'} />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter className="border-t border-[#e7ece5] p-3">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
