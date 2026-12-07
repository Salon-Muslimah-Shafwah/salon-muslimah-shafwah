import { useRequest } from "@/hooks/use-request";
import type { Id } from "@/types/api";
import { getSegments } from "./api";

/** Segmen RFM semua member. Dimuat terpisah dari data halaman supaya kegagalannya tidak menular. */
export function useSegments(version = 0) {
  return useRequest(`member-segmen-${version}`, (signal) => getSegments(signal));
}

/** Segmen satu member; null bila member tidak datang dalam jendela atau segmen belum/gagal dimuat. */
export function useMemberSegment(id: Id) {
  const { state } = useSegments();
  if (state.status !== "success") return { member: null, lookbackDays: 180 };
  return {
    member: state.data.members.find((member) => member.id === id) ?? null,
    lookbackDays: state.data.lookbackDays,
  };
}
