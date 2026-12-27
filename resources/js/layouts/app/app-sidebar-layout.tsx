import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { Notice } from '@/components/frs/notice';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const { flash } = usePage<{
        flash?: { error?: string | null; success?: string | null };
    }>().props;

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="min-w-0 overflow-x-clip">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {(flash?.error || flash?.success) && (
                    <div className="px-4 pt-4 md:px-6">
                        {flash.error && (
                            <Notice message={flash.error} tone="error" />
                        )}
                        {flash.success && (
                            <Notice message={flash.success} tone="success" />
                        )}
                    </div>
                )}
                {children}
            </AppContent>
        </AppShell>
    );
}
