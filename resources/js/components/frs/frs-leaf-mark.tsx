import type { SVGProps } from 'react';

export function FrsLeafMark({
    className = 'size-8',
    ...props
}: SVGProps<SVGSVGElement>) {
    return (
        <svg
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            aria-hidden="true"
            {...props}
        >
            <path
                d="M33.5 6.5C21.5 6.5 11.2 12.2 8.2 22.8C6.9 27.3 7.8 31.3 8.8 33.4C10.9 33.9 15.1 34.1 19.6 32.8C30.2 29.8 35.5 19.3 33.5 6.5Z"
                fill="url(#frs-leaf-main)"
            />
            <path
                d="M9.5 32.5C13.6 26.8 20.1 20.4 29.2 13.6"
                stroke="#F4FAF1"
                strokeWidth="2.4"
                strokeLinecap="round"
            />
            <path
                d="M16.2 25.4C15.2 22.1 15.8 18.8 17.5 16.4"
                stroke="#F4FAF1"
                strokeWidth="1.9"
                strokeLinecap="round"
            />
            <path
                d="M21.4 20.8C24.2 21.1 26.7 20.2 28.6 18.6"
                stroke="#F4FAF1"
                strokeWidth="1.9"
                strokeLinecap="round"
            />
            <defs>
                <linearGradient
                    id="frs-leaf-main"
                    x1="8"
                    y1="33"
                    x2="34"
                    y2="7"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop stopColor="#439638" />
                    <stop offset="0.55" stopColor="#6BB83D" />
                    <stop offset="1" stopColor="#8FD04F" />
                </linearGradient>
            </defs>
        </svg>
    );
}
