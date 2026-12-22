import { Link } from '@inertiajs/react';
import AppLogo from '@/components/app-logo';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="min-h-dvh bg-[#eef2ec] lg:grid lg:grid-cols-[0.95fr_1.05fr]">
            {/* Left Deep Forest Green Brand Panel matching reference Panel 2 */}
            <div className="relative hidden overflow-hidden bg-gradient-to-br from-[#1c5635] via-[#184d30] to-[#113b23] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
                {/* Soft subtle radial glow */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-[#6ec148]/15 blur-3xl"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-28 left-12 size-80 rounded-full bg-[#4ca848]/15 blur-3xl"
                />

                {/* Curved right diagonal edge into the light panel */}
                <svg
                    aria-hidden="true"
                    viewBox="0 0 120 800"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute top-0 -right-1 z-20 h-full w-20 text-[#f8faf7]"
                >
                    <path
                        d="M120 0H92C52 175 18 460 0 800H120V0Z"
                        fill="currentColor"
                    />
                </svg>

                <Link
                    href={home()}
                    className="relative z-10 inline-flex w-fit items-center"
                >
                    <AppLogo variant="light" />
                </Link>

                {/* Eco Takeout Box Visual */}
                <div className="relative z-10 my-auto flex flex-col items-center pr-10">
                    <div className="relative w-full max-w-[330px]">
                        <img
                            src="/images/login-eco-box.jpg"
                            alt="Wadah makanan ramah lingkungan FRS"
                            className="aspect-square w-full rounded-3xl object-cover mix-blend-lighten drop-shadow-[0_20px_35px_rgba(0,0,0,0.28)]"
                        />
                    </div>
                </div>

                <div className="relative z-10 max-w-md pr-12">
                    <p className="text-xl leading-snug font-medium tracking-tight text-white/95">
                        Sistem Pengelolaan Operasional Restoran Berbasis
                        Prediksi dan Reduksi Food Waste
                    </p>
                </div>
            </div>

            {/* Right Clean Form Panel */}
            <div className="flex min-h-dvh w-full items-center justify-center bg-[#f8faf7] px-6 py-10 lg:px-14">
                <div className="w-full max-w-[420px]">
                    <Link
                        href={home()}
                        className="mb-8 inline-flex items-center lg:hidden"
                    >
                        <AppLogo />
                    </Link>

                    <div className="mb-7 space-y-1.5">
                        <h1 className="text-3xl font-extrabold tracking-tight text-[#16241b]">
                            {title}
                        </h1>
                        <p className="text-sm text-[#5d6e63]">{description}</p>
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}
