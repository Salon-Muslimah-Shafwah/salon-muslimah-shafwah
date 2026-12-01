import { useState } from "react";

/** State kecil per perangkat (mis. sidebar diciutkan). Aman saat storage diblokir. */
export function useStoredBoolean(key: string, initial: boolean) {
  const [value, setValue] = useState(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored === null ? initial : stored === "1";
    } catch {
      return initial;
    }
  });
  function update(next: boolean) {
    setValue(next);
    try {
      window.localStorage.setItem(key, next ? "1" : "0");
    } catch {
      // Storage tidak tersedia; state tetap berlaku selama halaman terbuka.
    }
  }
  return [value, update] as const;
}
