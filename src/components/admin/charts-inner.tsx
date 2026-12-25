"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  border: "1px solid #E5DDD0",
  borderRadius: "10px",
  boxShadow: "0 4px 12px rgba(17,17,17,0.08)",
  fontSize: "12px",
  color: "#111111",
};

export function SparklineChartInner({
  data,
  dataKey,
  color,
}: {
  data: Array<Record<string, unknown>>;
  dataKey: string;
  color: string;
}) {
  return (
    <div className="h-10 w-16 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RevenueAreaChartInner({
  data,
}: {
  data: Array<{ date: string; volumeNaira: number; gifts: number; boxes: number }>;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="groveRevenueGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#12372A" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#12372A" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DC" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "#6B655D" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#6B655D" }}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Area
            type="monotone"
            dataKey="volumeNaira"
            name="Volume (₦)"
            stroke="#12372A"
            strokeWidth={2}
            fill="url(#groveRevenueGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GiftsBarChartInner({
  data,
}: {
  data: Array<{ date: string; gifts: number; boxes: number }>;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DC" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "#6B655D" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#6B655D" }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="boxes"
            name="Boxes"
            fill="#FF6B35"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PayoutStatusDonutInner({
  data,
}: {
  data: Array<{ name: string; value: number; color: string }>;
}) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={48}
            outerRadius={74}
            paddingAngle={3}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GrowthFunnelChartInner({
  data,
}: {
  data: Array<{ stage: string; count: number }>;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 16, right: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DC" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: "#6B655D" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            dataKey="stage"
            type="category"
            width={96}
            tick={{ fontSize: 12, fill: "#111111" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="count" name="Count" fill="#12372A" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LiveSessionsChartInner({
  data,
}: {
  data: Array<{ time: string; concurrent: number; giftLinks: number }>;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DC" vertical={false} />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 11, fill: "#6B655D" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#6B655D" }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Line
            type="monotone"
            dataKey="concurrent"
            name="All Sessions"
            stroke="#12372A"
            strokeWidth={2.5}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="giftLinks"
            name="Gift Links"
            stroke="#FF6B35"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
