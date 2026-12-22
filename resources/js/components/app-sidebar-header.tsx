import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    return (
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[#e5ebe3]/70 bg-[#f4f6f3]/90 px-4 backdrop-blur-xs transition-[width,height] ease-linear md:px-6 dark:border-sidebar-border/60 dark:bg-background/90">
            <div className="flex items-center gap-2">
                <SidebarTrigger className="-ml-1 text-[#4a5c50] hover:bg-[#e7efe5] hover:text-[#1f5a37]" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
        </header>
    );
}
