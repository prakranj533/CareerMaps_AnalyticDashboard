"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PunchInRecord } from "@/lib/punch-in";

const MONTH_FMT = new Intl.DateTimeFormat("en", { month: "short" });
const TOOLTIP_STYLE = {
  background: "rgba(255, 255, 255, 0.96)",
  borderRadius: 12,
  border: "1px solid rgba(148, 163, 184, 0.35)",
  boxShadow: "0 10px 30px rgba(15, 23, 42, 0.12)",
  fontSize: "0.8rem",
  padding: "10px 14px",
};

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayLabel = (d: Date) =>
  `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
};
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const truncate = (s: string, n = 18) => (s.length > n ? `${s.slice(0, n)}…` : s);

interface ClassesAnalyticsProps {
  records: PunchInRecord[];
  loading?: boolean;
  error?: string | null;
}

export default function ClassesAnalytics({ records, loading, error }: ClassesAnalyticsProps) {
  const today = useMemo(() => startOfDay(new Date()), []);

  const monthly = useMemo(() => {
    const buckets: { key: string; label: string; classes: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      buckets.push({
        key: `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`,
        label: `${MONTH_FMT.format(d)} '${String(d.getFullYear()).slice(2)}`,
        classes: 0,
      });
    }
    const index = new Map(buckets.map((b, i) => [b.key, i]));
    for (const r of records) {
      if (!r.timestamp) continue;
      const key = `${r.timestamp.getFullYear()}-${String(r.timestamp.getMonth()).padStart(2, "0")}`;
      const i = index.get(key);
      if (i !== undefined) buckets[i].classes += 1;
    }
    return buckets;
  }, [records, today]);

  const daily = useMemo(() => {
    const buckets: { key: string; label: string; classes: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(today, -i);
      buckets.push({ key: dayKey(d), label: dayLabel(d), classes: 0 });
    }
    const index = new Map(buckets.map((b, i) => [b.key, i]));
    for (const r of records) {
      if (!r.timestamp) continue;
      const i = index.get(dayKey(r.timestamp));
      if (i !== undefined) buckets[i].classes += 1;
    }
    return buckets;
  }, [records, today]);

  const studentsPerClass = useMemo(() => {
    const buckets: { key: string; label: string; avg: number | null }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(today, -i);
      buckets.push({ key: dayKey(d), label: dayLabel(d), avg: null });
    }
    const sums = new Map<string, { total: number; n: number }>();
    for (const r of records) {
      if (!r.timestamp) continue;
      const key = dayKey(r.timestamp);
      const agg = sums.get(key) ?? { total: 0, n: 0 };
      agg.total += r.totalStudents;
      agg.n += 1;
      sums.set(key, agg);
    }
    for (const b of buckets) {
      const agg = sums.get(b.key);
      if (agg && agg.n > 0) b.avg = Math.round((agg.total / agg.n) * 10) / 10;
    }
    return buckets;
  }, [records, today]);

  const topCenters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      const name = r.classNameRaw || r.centerLabel;
      if (!name) continue;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name: truncate(name), fullName: name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [records]);

  const totalClasses = records.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Punch-in analytics
        </h2>
        <p className="text-xs text-slate-400">
          {loading ? "Loading…" : error ? "Could not load punch-in data" : `${totalClasses} punched-in classes`}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="surface-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Classes per month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.35)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fontWeight: 600, fill: "#475569" }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    width={32}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(167, 139, 250, 0.1)" }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value) => [`${value} classes`, "Classes"]}
                  />
                  <Bar dataKey="classes" fill="#A78BFA" radius={[7, 7, 0, 0]} maxBarSize={42}>
                    {monthly.map((entry, i) => (
                      <Cell key={i} fill={i === monthly.length - 1 ? "#7C3AED" : "#A78BFA"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="surface-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Classes per day
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.35)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fontWeight: 600, fill: "#475569" }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    width={32}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(245, 158, 11, 0.1)" }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value) => [`${value} classes`, "Classes"]}
                  />
                  <Bar dataKey="classes" fill="#FBBF24" radius={[7, 7, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="surface-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Students per class
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={studentsPerClass} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.35)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fontWeight: 600, fill: "#475569" }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    width={32}
                    domain={[0, "dataMax + 4"]}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value) => [`${value} students`, "Avg per class"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="avg"
                    stroke="#0EA5E9"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#0EA5E9" }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="surface-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Top centers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCenters} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid horizontal={false} strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.35)" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={false}
                    tickLine={false}
                    width={130}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(34, 197, 94, 0.08)" }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value, _name, props) => [`${value} classes`, props?.payload?.fullName ?? "Center"]}
                  />
                  <Bar dataKey="count" fill="#22C55E" radius={[0, 7, 7, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
