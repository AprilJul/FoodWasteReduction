import { useState } from 'react';
import { formatIdNumber } from '@/lib/frs-media';

export type ChartPoint = {
    date: string;
    label: string;
    aktual: number;
    prediksi: number;
};

export type ChartSummary = {
    comparedDays: number;
    predictedMenuCount: number;
    avgAbsError: number | null;
    avgPctError: number | null;
    statusLabel: string;
    interpretation: string;
};

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i += 1) {
        const p0 = points[Math.max(i - 1, 0)];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[Math.min(i + 2, points.length - 1)];

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return path;
}

export function PredictionChart({
    data,
    summary,
}: {
    data: ChartPoint[];
    summary?: ChartSummary;
}) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    const width = 620;
    const height = 220;
    const padLeft = 38;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 32;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxVal = Math.max(
        10,
        ...data.map((d) => Math.max(d.aktual, d.prediksi)),
    );
    const niceMax = Math.ceil(maxVal / 10) * 10;

    const toX = (index: number) =>
        padLeft +
        (data.length <= 1 ? plotW / 2 : (index / (data.length - 1)) * plotW);
    const toY = (val: number) => padTop + plotH - (val / niceMax) * plotH;

    const actualPts = data.map((d, idx) => ({
        x: toX(idx),
        y: toY(d.aktual),
    }));
    const predPts = data.map((d, idx) => ({
        x: toX(idx),
        y: toY(d.prediksi),
    }));

    const actualLine = buildSmoothPath(actualPts);
    const predLine = buildSmoothPath(predPts);
    const actualArea =
        actualPts.length > 1
            ? `${actualLine} L ${actualPts[actualPts.length - 1].x} ${padTop + plotH} L ${actualPts[0].x} ${padTop + plotH} Z`
            : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
        value: Math.round(niceMax * ratio),
        y: padTop + plotH - ratio * plotH,
    }));

    const activePoint = hoveredIndex !== null ? data[hoveredIndex] : null;

    return (
        <div className="relative w-full">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[#4e5f54]">
                {summary && (
                    <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            summary.avgPctError === null
                                ? 'bg-[#f1f5f0] text-[#55665b]'
                                : summary.avgPctError <= 15
                                  ? 'bg-[#e8f4e7] text-[#1f5a37]'
                                  : summary.avgPctError <= 30
                                    ? 'bg-[#fef3e2] text-[#b45309]'
                                    : 'bg-[#fdeceb] text-[#c93b2b]'
                        }`}
                    >
                        {summary.statusLabel}
                    </span>
                )}
                <div className="ml-auto flex flex-wrap items-center gap-5">
                    <span className="inline-flex items-center gap-2">
                        <span className="h-1 w-5 rounded-full bg-[#1f5a37]" />
                        Penjualan Aktual
                    </span>
                    <span className="inline-flex items-center gap-2">
                        <span className="h-0.5 w-5 border-t-2 border-dashed border-[#69b34c]" />
                        Perkiraan Penjualan
                    </span>
                </div>
            </div>

            <div className="relative">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    className="h-[220px] w-full overflow-visible"
                    role="img"
                    aria-label="Grafik Prediksi vs Aktual Penjualan Menu"
                >
                    <defs>
                        <linearGradient
                            id="frs-chart-fill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                        >
                            <stop
                                offset="0%"
                                stopColor="#2f7d4d"
                                stopOpacity="0.22"
                            />
                            <stop
                                offset="100%"
                                stopColor="#2f7d4d"
                                stopOpacity="0.01"
                            />
                        </linearGradient>
                    </defs>

                    {/* Horizontal Gridlines & Y Labels */}
                    {yTicks.map((tick) => (
                        <g key={tick.value}>
                            <line
                                x1={padLeft}
                                x2={width - padRight}
                                y1={tick.y}
                                y2={tick.y}
                                stroke="#e7ede5"
                                strokeWidth="1"
                            />
                            <text
                                x={padLeft - 8}
                                y={tick.y + 4}
                                textAnchor="end"
                                className="fill-[#7c8c81] text-[10px]"
                            >
                                {tick.value}
                            </text>
                        </g>
                    ))}

                    {/* Area under Actual */}
                    {actualArea && (
                        <path d={actualArea} fill="url(#frs-chart-fill)" />
                    )}

                    {/* Predicted dashed line */}
                    {predLine && (
                        <path
                            d={predLine}
                            fill="none"
                            stroke="#69b34c"
                            strokeWidth="2.2"
                            strokeDasharray="5 5"
                            strokeLinecap="round"
                        />
                    )}

                    {/* Actual solid line */}
                    {actualLine && (
                        <path
                            d={actualLine}
                            fill="none"
                            stroke="#1f5a37"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                        />
                    )}

                    {/* Interactive hover targets & dots */}
                    {data.map((d, idx) => {
                        const x = toX(idx);
                        const showLabel =
                            idx === 0 ||
                            idx === data.length - 1 ||
                            idx % 3 === 0;
                        const isHovered = hoveredIndex === idx;

                        return (
                            <g
                                key={d.date}
                                onMouseEnter={() => setHoveredIndex(idx)}
                                onMouseLeave={() => setHoveredIndex(null)}
                                className="cursor-pointer"
                            >
                                {isHovered && (
                                    <line
                                        x1={x}
                                        x2={x}
                                        y1={padTop}
                                        y2={padTop + plotH}
                                        stroke="#1f5a37"
                                        strokeOpacity="0.25"
                                        strokeDasharray="3 3"
                                    />
                                )}
                                <circle
                                    cx={x}
                                    cy={toY(d.aktual)}
                                    r={isHovered ? 4.5 : 0}
                                    fill="#1f5a37"
                                    stroke="#ffffff"
                                    strokeWidth="2"
                                />
                                <circle
                                    cx={x}
                                    cy={toY(d.prediksi)}
                                    r={isHovered ? 4 : 0}
                                    fill="#69b34c"
                                    stroke="#ffffff"
                                    strokeWidth="2"
                                />
                                <rect
                                    x={x - plotW / Math.max(data.length * 2, 2)}
                                    y={padTop}
                                    width={plotW / Math.max(data.length, 1)}
                                    height={plotH}
                                    fill="transparent"
                                />
                                {showLabel && (
                                    <text
                                        x={x}
                                        y={height - 8}
                                        textAnchor="middle"
                                        className="fill-[#7c8c81] text-[10px]"
                                    >
                                        {d.label}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </svg>

                {activePoint && (
                    <div className="pointer-events-none absolute top-1 left-12 rounded-xl border border-[#dce6d9] bg-white/95 px-3.5 py-2 text-xs shadow-md backdrop-blur-xs">
                        <p className="font-semibold text-[#17241b]">
                            {activePoint.label}
                        </p>
                        <p className="mt-0.5 text-[#1f5a37]">
                            Aktual:{' '}
                            <strong>
                                {formatIdNumber(activePoint.aktual)} porsi
                            </strong>
                        </p>
                        <p className="text-[#4e8f35]">
                            Perkiraan:{' '}
                            <strong>
                                {formatIdNumber(activePoint.prediksi)} porsi
                            </strong>
                        </p>
                        <p className="mt-0.5 border-t border-[#edf1ec] pt-1 text-[11px] text-[#54665a]">
                            Selisih:{' '}
                            <strong>
                                {activePoint.prediksi - activePoint.aktual >= 0
                                    ? '+'
                                    : ''}
                                {formatIdNumber(
                                    activePoint.prediksi - activePoint.aktual,
                                )}{' '}
                                porsi
                            </strong>
                        </p>
                    </div>
                )}
            </div>

            {summary && (
                <div className="mt-3 rounded-xl bg-[#f6f9f5] px-3.5 py-2.5 text-xs text-[#4b5c51]">
                    <p>{summary.interpretation}</p>
                    <p className="mt-1 text-[11px] text-[#738378]">
                        {summary.predictedMenuCount > 0
                            ? `Membandingkan ${summary.predictedMenuCount} menu yang memiliki perkiraan pada periode ini. `
                            : ''}
                        Hasil perkiraan bersifat estimasi dan bukan angka pasti.
                    </p>
                </div>
            )}
        </div>
    );
}
