import type { Forecast } from "@/types/api";
import { rangeLabel } from "./period";

type Ready = Extract<Forecast, { ready: true }>;

const weekday = new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" });

/** Prakiraan dibulatkan ke item utuh; desimalnya tidak berarti apa-apa bagi Owner. */
export function forecastView(forecast: Ready) {
  const days = forecast.daily.map((day) => ({
    ...day,
    label: `${weekday.format(new Date(`${day.date}T00:00:00Z`))} ${Number(day.date.slice(8))}`,
    value: Math.round(day.items),
    range: `${Math.floor(day.low)}–${Math.ceil(day.high)}`,
  }));
  const busiest = days.reduce((best, day) => (day.items > best.items ? day : best), days[0]);
  return {
    period: rangeLabel({ from: days[0].date, to: days[days.length - 1].date }),
    total: Math.round(forecast.daily.reduce((sum, day) => sum + day.items, 0)),
    busiest,
    days,
    categories: forecast.categories
      .filter((row) => row.items >= 0.5 || row.lastWeek > 0)
      .map((row) => ({
        key: row.name,
        label: row.name,
        value: row.items,
        display: `±${Math.round(row.items)}`,
        note: `${Math.floor(row.low)}–${Math.ceil(row.high)} · minggu lalu ${row.lastWeek}`,
      })),
    method:
      forecast.model === "random_forest"
        ? "Dihitung dengan Random Forest, yang paling tepat saat diuji ke minggu-minggu terakhir."
        : "Dihitung dari rata-rata hari yang sama empat minggu terakhir, yang paling tepat saat diuji.",
  };
}
