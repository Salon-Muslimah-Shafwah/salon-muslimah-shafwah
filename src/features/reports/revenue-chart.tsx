"use client";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import { format, parseISO } from "date-fns";
import { id } from "date-fns/locale";
import { rupiah } from "@/lib/format";
export function RevenueChart({
  data,
}: {
  data: { day: string; sales: number; refunds: number }[];
}) {
  if (!data.length)
    return (
      <p>
        Belum ada pembayaran dalam 30 hari terakhir. Grafik akan terisi setelah transaksi dicatat.
      </p>
    );
  return (
    <div
      className="chart"
      role="img"
      aria-label="Grafik penjualan dan pengembalian dana 30 hari terakhir"
    >
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke="#d9ded5" />
          <XAxis
            dataKey="day"
            tickFormatter={(value: string) => format(parseISO(value), "d MMM", { locale: id })}
          />
          <YAxis tickFormatter={(value: number) => `${Number(value) / 1000}rb`} width={65} />
          <Tooltip
            formatter={(value: unknown) => rupiah(Number(value))}
            labelFormatter={(value: unknown) =>
              format(parseISO(String(value)), "d MMMM yyyy", { locale: id })
            }
          />
          <Legend />
          <Bar dataKey="sales" name="Penjualan lunas" fill="#365547" />
          <Bar dataKey="refunds" name="Pengembalian dana" fill="#8a542e" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
