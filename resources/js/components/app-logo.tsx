import { FrsLeafMark } from '@/components/frs/frs-leaf-mark';

export default function AppLogo({
    variant = 'default',
    compact = false,
}: {
    variant?: 'default' | 'light';
    compact?: boolean;
}) {
    const isLight = variant === 'light';

    return (
        <div className="flex items-center gap-2.5">
            <FrsLeafMark className="size-8 shrink-0" />
            {!compact && (
                <div className="grid min-w-0 flex-1 text-left">
                    <span
                        className={`truncate text-lg leading-none font-extrabold tracking-tight ${
                            isLight
                                ? 'text-white'
                                : 'text-[#1c5231] dark:text-emerald-300'
                        }`}
                    >
                        FRS
                    </span>
                    <span
                        className={`mt-0.5 truncate text-[10px] leading-tight font-medium ${
                            isLight
                                ? 'text-white/80'
                                : 'text-[#5b6b60] dark:text-muted-foreground'
                        }`}
                    >
                        FoodWaste Reduction System
                    </span>
                </div>
            )}
        </div>
    );
}
