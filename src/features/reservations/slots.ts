import type { Slot } from "./api";

export function uniqueSlotTimes(slots: Slot[]) {
  const seen = new Set<string>();
  const times: { startsAt: string; time: string }[] = [];
  for (const slot of slots) {
    if (seen.has(slot.startsAt)) continue;
    seen.add(slot.startsAt);
    times.push({ startsAt: slot.startsAt, time: slot.time });
  }
  return times;
}
