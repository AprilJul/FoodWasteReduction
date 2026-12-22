import { Link, usePage } from '@inertiajs/react';
import {
    Bell,
    BookOpen,
    Boxes,
    CalendarClock,
    ClipboardList,
    Database,
    FileBarChart2,
    LayoutGrid,
    PackageCheck,
    ReceiptText,
    ShoppingCart,
    Store,
    Trash2,
    TrendingUp,
    Truck,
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
                  { title: 'Kasir (POS)', href: '/orders', icon: Store },
                  {
                      title: 'Riwayat Transaksi',
                      href: '/orders?tab=history',
                      icon: ReceiptText,
                  },
                  { title: 'Menu', href: '/menus', icon: BookOpen },
                  {
                      title: 'Laporan Penjualan',
                      href: dashboard(),
                      icon: FileBarChart2,
                  },
              ]
            : role === 'KITCHEN_STAFF'
              ? [
                    { title: 'Dashboard', href: dashboard(), icon: LayoutGrid },
                    {
                        title: 'Inventori Bahan',
                        href: '/inventory',
                        icon: Boxes,
                    },
                    {
                        title: 'Resep & Menu',
                        href: '/menus',
                        icon: Utensils,
                    },
                    {
                        title: 'Pencatatan Waste',
                        href: '/inventory?tab=waste',
                        icon: Trash2,
                    },
                    {
                        title: 'Jadwal Produksi',
                        href: '/orders',
                        icon: CalendarClock,
                    },
                    {
                        title: 'Notifikasi',
                        href: '/dashboard?tab=notifications',
                        icon: Bell,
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
                          title: 'Purchase Plan',
                          href: '/purchasing',
                          icon: ClipboardList,
                      },
                      {
                          title: 'Pembelian',
                          href: '/purchasing?tab=purchases',
                          icon: ShoppingCart,
                      },
                      {
                          title: 'Supplier',
                          href: '/purchasing?tab=suppliers',
                          icon: Truck,
                      },
                      {
                          title: 'Inventori',
                          href: '/inventory',
                          icon: PackageCheck,
                      },
                      {
                          title: 'Laporan',
                          href: '/forecasts',
                          icon: FileBarChart2,
                          children: [
                              { title: 'Prediksi Menu', href: '/forecasts' },
                              {
                                  title: 'Status Purchase Plan',
                                  href: '/purchasing?tab=plans',
                              },
                          ],
                      },
                  ]
                : [
                      {
                          title: 'Dashboard',
                          href: dashboard(),
                          icon: LayoutGrid,
                      },
                      {
                          title: 'Prediksi Menu',
                          href: '/forecasts',
                          icon: TrendingUp,
                      },
                      {
                          title: 'Purchase Plan',
                          href: '/purchasing',
                          icon: ShoppingCart,
                      },
                      {
                          title: 'Laporan',
                          href: '/orders',
                          icon: FileBarChart2,
                          children: [
                              { title: 'Penjualan & POS', href: '/orders' },
                              {
                                  title: 'Riwayat Transaksi',
                                  href: '/orders?tab=history',
                              },
                              {
                                  title: 'Food Waste',
                                  href: '/inventory?tab=waste',
                              },
                          ],
                      },
                      {
                          title: 'Master Data',
                          href: '/menus',
                          icon: Database,
                          children: [
                              { title: 'Menu & Resep', href: '/menus' },
                              { title: 'Inventori Bahan', href: '/inventory' },
                              {
                                  title: 'Supplier & Jadwal',
                                  href: '/purchasing?tab=suppliers',
                              },
                              {
                                  title: 'Pengguna & Role',
                                  href: '/dashboard?tab=users',
                              },
                          ],
                      },
                  ];

    return (
        <Sidebar
            collapsible="icon"
            variant="inset"
            className="border-r border-[#e5ebe3] bg-[#f7f8f5] dark:border-sidebar-border dark:bg-sidebar"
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

            <SidebarFooter className="border-t border-[#e7ece5] p-3 dark:border-sidebar-border">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
