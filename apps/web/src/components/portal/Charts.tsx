'use client';

/**
 * Dashboard charts. Colours come from the design tokens (CONTRACT §5): navy is
 * demand, teal is output, amber is reserved for SLA so it never loses meaning.
 */
import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '@/components/ui';
import type { TicketMetrics } from '@/lib/api/types';

const AXIS = { fontSize: 11, fill: '#5A6B82' } as const;

function tooltipStyle() {
  return {
    borderRadius: 10,
    border: '1px solid #E3E9F2',
    boxShadow: '0 8px 24px -12px rgba(11,18,32,.18)',
    fontSize: 12,
    background: '#FFFFFF',
    color: '#0B1220',
  } as const;
}

function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export function TrendChart({ trend, className }: { trend: TicketMetrics['trend']; className?: string }) {
  if (!trend?.length) {
    return (
      <EmptyState
        title="No activity in the last 14 days"
        message="Once tickets start arriving this chart shows created versus resolved per day."
        className={className}
      />
    );
  }

  const data = trend.map((point) => ({ ...point, label: shortDate(point.date) }));

  return (
    <div className={className} style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
          <defs>
            <linearGradient id="cd-created" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E4C92" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#0E4C92" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="cd-resolved" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00B39A" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#00B39A" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#E3E9F2" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: '#E3E9F2' }} minTickGap={12} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
          <Tooltip contentStyle={tooltipStyle()} labelStyle={{ fontWeight: 600, marginBottom: 4 }} />
          <Area
            type="monotone"
            dataKey="created"
            stroke="#0E4C92"
            strokeWidth={2}
            fill="url(#cd-created)"
            name="Created"
            dot={false}
            activeDot={{ r: 3.5 }}
          />
          <Area
            type="monotone"
            dataKey="resolved"
            stroke="#00B39A"
            strokeWidth={2}
            fill="url(#cd-resolved)"
            name="Resolved"
            dot={false}
            activeDot={{ r: 3.5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBarChart({ data, className }: { data: TicketMetrics['byCategory']; className?: string }) {
  if (!data?.length) {
    return (
      <EmptyState
        title="No tickets by category yet"
        message="Categories appear here once tickets have been raised against them."
        className={className}
      />
    );
  }

  const rows = [...data]
    .sort((a, b) => a.count - b.count)
    .slice(-8)
    .map((row) => ({ name: row.name, count: row.count }));

  const max = Math.max(...rows.map((r) => r.count), 1);

  return (
    <div className={className} style={{ width: '100%', height: Math.max(180, rows.length * 34) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="#E3E9F2" strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={120}
            interval={0}
          />
          <Tooltip contentStyle={tooltipStyle()} cursor={{ fill: 'rgba(14,76,146,.06)' }} />
          <Bar dataKey="count" name="Tickets" radius={[0, 6, 6, 0]} barSize={16}>
            {rows.map((row) => (
              <Cell
                key={row.name}
                // Heaviest category reads as the hottest — the eye lands there first.
                fill={row.count === max ? '#0E4C92' : row.count >= max * 0.6 ? '#4C7ECD' : '#B0C9EE'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
