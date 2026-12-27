"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function WorkoutsPerWeekChart({
  data,
  color,
}: {
  data: { week: string; count: number }[];
  color: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
        <XAxis dataKey="week" tick={{ fontSize: 12, fill: "#9ca3af" }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#9ca3af" }} />
        <Tooltip
          cursor={{ fill: "#f9fafb" }}
          contentStyle={{
            border: "1px solid #e5e7eb",
            borderRadius: "0.75rem",
          }}
        />
        <Bar dataKey="count" fill={color} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StrengthTrendChart({
  data,
  color,
}: {
  data: { date: string; weight: number }[];
  color: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
        <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#9ca3af" }} />
        <YAxis tick={{ fontSize: 12, fill: "#9ca3af" }} />
        <Tooltip
          cursor={{ stroke: "#e5e7eb", strokeWidth: 1 }}
          contentStyle={{
            border: "1px solid #e5e7eb",
            borderRadius: "0.75rem",
          }}
        />
        <Line
          type="monotone"
          dataKey="weight"
          stroke={color}
          strokeWidth={2}
          dot={{ r: 3 }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
