import { Link, usePage } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/types';

function toUrlString(href: NavItem['href']): string {
    return typeof href === 'string' ? href : href.url;
}

function matchesUrl(currentUrl: string, targetHref: NavItem['href']): boolean {
    const target = toUrlString(targetHref);
    if (target.includes('?')) {
        return currentUrl === target;
    }
    const [currentPath, currentQuery] = currentUrl.split('?');
    if (currentQuery && target === currentPath) {
        return false;
    }
    return currentPath === target;
}

export function NavMain({ items }: { items: NavItem[] }) {
    const page = usePage();
    const currentUrl = page.url;

    return (
        <SidebarGroup className="px-3 py-2">
            <SidebarMenu className="gap-1">
                {items.map((item) => {
                    if (item.children && item.children.length > 0) {
                        return (
                            <CollapsibleNavGroup
                                key={item.title}
                                item={item}
                                currentUrl={currentUrl}
                            />
                        );
                    }

                    const active = matchesUrl(currentUrl, item.href);

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={active}
                                tooltip={{ children: item.title }}
                                className={
                                    active
                                        ? 'h-10 rounded-xl bg-[#1f5a37] px-3.5 font-semibold text-white shadow-xs hover:bg-[#1a4d2f] hover:text-white data-[active=true]:bg-[#1f5a37] data-[active=true]:text-white'
                                        : 'h-10 rounded-xl px-3.5 font-medium text-[#37463c] hover:bg-[#eaf1e8] hover:text-[#1b4d2f] dark:text-sidebar-foreground dark:hover:bg-sidebar-accent'
                                }
                            >
                                <Link href={item.href} prefetch>
                                    {item.icon && (
                                        <item.icon className="size-[18px] shrink-0" />
                                    )}
                                    <span>{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}

function CollapsibleNavGroup({
    item,
    currentUrl,
}: {
    item: NavItem;
    currentUrl: string;
}) {
    const hasActiveChild =
        item.children?.some((child) => matchesUrl(currentUrl, child.href)) ??
        false;
    const [open, setOpen] = useState(hasActiveChild);

    return (
        <Collapsible
            open={open}
            onOpenChange={setOpen}
            className="group/collapsible"
        >
            <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                        tooltip={{ children: item.title }}
                        className={`h-10 rounded-xl px-3.5 font-medium transition ${
                            hasActiveChild
                                ? 'bg-[#e7f1e5] text-[#1c5131]'
                                : 'text-[#37463c] hover:bg-[#eaf1e8] hover:text-[#1b4d2f]'
                        }`}
                    >
                        {item.icon && (
                            <item.icon className="size-[18px] shrink-0" />
                        )}
                        <span>{item.title}</span>
                        <ChevronDown
                            className={`ml-auto size-4 text-[#6c7c71] transition-transform duration-200 ${
                                open ? 'rotate-180' : ''
                            }`}
                        />
                    </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                    <SidebarMenuSub className="mt-1 ml-5 border-l border-[#dce6d9] pl-2.5">
                        {item.children?.map((child) => {
                            const active = matchesUrl(currentUrl, child.href);
                            return (
                                <SidebarMenuSubItem key={child.title}>
                                    <SidebarMenuSubButton
                                        asChild
                                        isActive={active}
                                        className={
                                            active
                                                ? 'rounded-lg bg-[#1f5a37] font-medium text-white hover:bg-[#1a4d2f] hover:text-white data-[active=true]:bg-[#1f5a37] data-[active=true]:text-white'
                                                : 'rounded-lg text-[#4a5a4f] hover:bg-[#eaf1e8] hover:text-[#1b4d2f]'
                                        }
                                    >
                                        <Link href={child.href} prefetch>
                                            <span>{child.title}</span>
                                        </Link>
                                    </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                            );
                        })}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
}
