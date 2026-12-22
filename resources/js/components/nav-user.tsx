import { usePage } from '@inertiajs/react';
import { ChevronDown, UserRound } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useIsMobile } from '@/hooks/use-mobile';
import { ROLE_META } from '@/lib/frs-media';

export function NavUser() {
    const { auth } = usePage().props;
    const { state } = useSidebar();
    const isMobile = useIsMobile();

    if (!auth.user) {
        return null;
    }

    const roleInfo = ROLE_META[auth.user.role ?? 'KASIR'] ?? {
        label: auth.user.name,
        shortLabel: auth.user.name,
    };

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="group h-12 rounded-xl px-2 text-[#1d2b22] hover:bg-[#eaf1e8] data-[state=open]:bg-[#eaf1e8] dark:text-sidebar-foreground"
                            data-test="sidebar-menu-button"
                        >
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e3ece1] text-[#285338] dark:bg-sidebar-accent dark:text-emerald-300">
                                <UserRound className="size-4" />
                            </span>
                            <div className="grid flex-1 text-left leading-tight">
                                <span className="truncate text-sm font-semibold text-[#17241b] dark:text-foreground">
                                    {roleInfo.shortLabel}
                                </span>
                                <span className="truncate text-xs text-[#647569] dark:text-muted-foreground">
                                    {auth.user.email}
                                </span>
                            </div>
                            <ChevronDown className="ml-auto size-4 text-[#738378]" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-xl border-[#e4eae2]"
                        align="end"
                        side={
                            isMobile
                                ? 'bottom'
                                : state === 'collapsed'
                                  ? 'left'
                                  : 'top'
                        }
                    >
                        <UserMenuContent user={auth.user} />
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
