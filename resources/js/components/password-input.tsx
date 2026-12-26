import { Eye, EyeOff } from 'lucide-react';
import type { ComponentProps, Ref } from 'react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function PasswordInput({
    className,
    ref,
    ...props
}: Omit<ComponentProps<'input'>, 'type'> & { ref?: Ref<HTMLInputElement> }) {
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="relative">
            <Input
                type={showPassword ? 'text' : 'password'}
                className={cn('pr-10', className)}
                ref={ref}
                {...props}
            />
            <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center justify-center rounded-r-md px-3.5 text-muted-foreground transition-colors duration-150 ease-in-out hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                tabIndex={-1}
            >
                <span className="frs-icon-swap" aria-hidden="true">
                    <Eye
                        className={cn(
                            'frs-icon-swap-item size-4',
                            showPassword
                                ? 'scale-90 opacity-0 blur-[2px]'
                                : 'blur-0 scale-100 opacity-100',
                        )}
                    />
                    <EyeOff
                        className={cn(
                            'frs-icon-swap-item size-4',
                            showPassword
                                ? 'blur-0 scale-100 opacity-100'
                                : 'scale-90 opacity-0 blur-[2px]',
                        )}
                    />
                </span>
            </button>
        </div>
    );
}
