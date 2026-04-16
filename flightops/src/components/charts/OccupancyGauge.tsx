'use client';

import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

export function OccupancyGauge({ pct }: { pct: number }) {
  const value = Math.min(100, Math.max(0, pct));
  const color = value >= 98 ? '#ef4444' : value >= 85 ? '#f59e0b' : '#22c55e';
  const data = [
    { value: value },
    { value: 100 - value },
  ];

  return (
    <div className="relative flex items-center justify-center">
      <ResponsiveContainer width="100%" height={160}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="80%"
            startAngle={180}
            endAngle={0}
            innerRadius={60}
            outerRadius={80}
            dataKey="value"
            strokeWidth={0}
          >
            <Cell fill={color} />
            <Cell fill="#e5e7eb" className="dark:fill-gray-700" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute bottom-6 text-center">
        <p className="text-3xl font-bold" style={{ color }}>{Math.round(value)}%</p>
        <p className="text-xs text-gray-500">Occupancy</p>
      </div>
    </div>
  );
}
