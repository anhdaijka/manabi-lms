"use client";

import { useState } from "react";
import { BarChart3, Globe2 } from "lucide-react";
import { PixelFlag } from "@/components/shared/pixel-flag";
import type { SubjectType } from "@/lib/schemas/contracts";

export interface DailyGrowthPoint {
  dateLabel: string;
  isoDate: string;
  users: number;
  submissions: number;
}

export interface LanguageDistributionPoint {
  subject: SubjectType;
  label: string;
  count: number;
  pct: number;
}

interface AdminAnalyticsChartsProps {
  growthSeries: DailyGrowthPoint[];
  languageDistribution: LanguageDistributionPoint[];
}

export function AdminAnalyticsCharts({
  growthSeries,
  languageDistribution,
}: AdminAnalyticsChartsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = Math.max(
    4,
    ...growthSeries.map((d) => Math.max(d.users, d.submissions))
  );

  const activePoint =
    hoveredIdx !== null ? growthSeries[hoveredIdx] ?? null : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
      {/* 14-Day Growth Activity SVG Bar Chart */}
      <div className="clay-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Hoạt động tăng trưởng (14 ngày gần nhất)
            </h3>
            <p className="text-xs text-muted-foreground">
              Người dùng mới đăng ký & lượt nộp bài học sinh theo ngày
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-primary" />
              Học viên mới
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
              Bài nộp
            </span>
          </div>
        </div>

        {/* Tooltip strip */}
        <div className="h-6 flex items-center justify-between text-xs text-muted-foreground">
          {activePoint ? (
            <span className="font-medium text-foreground tabular-nums">
              Ngày {activePoint.dateLabel}:{" "}
              <strong className="text-primary">
                +{activePoint.users} người dùng
              </strong>{" "}
              ·{" "}
              <strong className="text-amber-600 dark:text-amber-400">
                {activePoint.submissions} bài nộp
              </strong>
            </span>
          ) : (
            <span>Di chuột vào cột bất kỳ để xem số liệu chi tiết từng ngày</span>
          )}
        </div>

        {/* Responsive SVG Chart */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 560 190"
            className="w-full min-w-[420px] h-48 overflow-visible"
            role="img"
            aria-label="Biểu đồ tăng trưởng người dùng và bài nộp 14 ngày"
          >
            {/* Subtle horizontal gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const y = 160 - ratio * 136;
              const val = Math.round(maxVal * ratio);
              return (
                <g key={idx}>
                  <line
                    x1="28"
                    y1={y}
                    x2="552"
                    y2={y}
                    stroke="currentColor"
                    className="text-border"
                    strokeDasharray={ratio === 0 ? undefined : "3 3"}
                    strokeWidth="1"
                  />
                  <text
                    x="22"
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    className="fill-muted-foreground font-mono"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Grouped daily bars */}
            {growthSeries.map((pt, i) => {
              const colW = 516 / Math.max(1, growthSeries.length);
              const baseX = 32 + i * colW;
              const barW = Math.max(6, Math.min(12, colW * 0.32));
              const hUsers = (pt.users / maxVal) * 136;
              const hSubs = (pt.submissions / maxVal) * 136;
              const isHovered = hoveredIdx === i;

              return (
                <g
                  key={pt.isoDate}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={baseX}
                    y={16}
                    width={colW}
                    height={150}
                    fill="currentColor"
                    className={
                      isHovered ? "text-muted/60" : "text-transparent"
                    }
                    rx="4"
                  />
                  {/* Users bar */}
                  <rect
                    x={baseX + colW * 0.16}
                    y={160 - Math.max(2, hUsers)}
                    width={barW}
                    height={Math.max(2, hUsers)}
                    rx="3"
                    className="fill-primary transition-opacity"
                    opacity={isHovered ? 1 : 0.88}
                  />
                  {/* Submissions bar */}
                  <rect
                    x={baseX + colW * 0.16 + barW + 3}
                    y={160 - Math.max(2, hSubs)}
                    width={barW}
                    height={Math.max(2, hSubs)}
                    rx="3"
                    fill="#F59E0B"
                    opacity={isHovered ? 1 : 0.85}
                  />
                  {/* Show every second label cleanly */}
                  {(i % 2 === 0 || i === growthSeries.length - 1) && (
                    <text
                      x={baseX + colW / 2}
                      y={178}
                      textAnchor="middle"
                      fontSize="10"
                      className="fill-muted-foreground font-mono"
                    >
                      {pt.dateLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Courses by Language Distribution */}
      <div className="clay-card p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-primary" />
            Phân bổ Khóa học theo Ngôn ngữ
          </h3>
          <p className="text-xs text-muted-foreground">
            Tỉ trọng giáo trình đang hoạt động trên nền tảng
          </p>
        </div>

        <div className="space-y-3.5 pt-1">
          {languageDistribution.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">
              Chưa có khóa học nào được tạo trên hệ thống.
            </p>
          ) : (
            languageDistribution.map((row) => (
              <div key={row.subject} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-foreground">
                    <PixelFlag subject={row.subject} size="sm" />
                    {row.label}
                  </span>
                  <span className="font-mono text-muted-foreground tabular-nums">
                    <strong className="text-foreground">{row.count}</strong> (
                    {row.pct}%)
                  </span>
                </div>
                <div className="clay-inset h-3 w-full overflow-hidden rounded-full p-0.5">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${Math.max(4, row.pct)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
