import { useLayoutEffect, useRef, type ChangeEvent, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { caretAfterDigits, formatNationalPhone, formatPhone, phoneDigits } from "@/lib/phone";
import { cn } from "@/lib/utils";

type PhoneInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "ref"> & {
  /** Teks berformat, mis. "0812-3456-7890". */
  value: string;
  onValueChange: (value: string) => void;
  /** Kolom dengan awalan +62 tetap: tanpa 0 di depan ("812-3456-7890"). */
  national?: boolean;
};

/**
 * Input No. HP yang langsung mengikuti contoh format saat diketik atau ditempel.
 * Kursor tetap di posisinya saat mengedit di tengah, dan backspace tepat di belakang strip
 * ikut menghapus digit di depannya.
 */
export function PhoneInput({
  value,
  onValueChange,
  national = false,
  className,
  ...props
}: PhoneInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const format = national ? formatNationalPhone : formatPhone;

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (caret.current === null || !input || document.activeElement !== input) return;
    input.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    let raw = input.value;
    let position = input.selectionStart ?? raw.length;
    const inputType = (event.nativeEvent as InputEvent).inputType;
    if (phoneDigits(raw) === phoneDigits(value) && raw.length < value.length) {
      if (inputType === "deleteContentBackward") {
        const head = raw.slice(0, position).replace(/\d(?=\D*$)/, "");
        raw = head + raw.slice(position);
        position = head.length;
      } else if (inputType === "deleteContentForward") {
        raw = raw.slice(0, position) + raw.slice(position).replace(/\d/, "");
      }
    }
    const next = format(raw);
    const target = caretAfterDigits(next, phoneDigits(format(raw.slice(0, position))).length);
    caret.current = target;
    onValueChange(next);
    // Nilai tidak berubah (mis. mengetik huruf): React tidak merender ulang, jadi kembalikan
    // kursor di sini supaya tidak melompat ke akhir.
    if (next === value) requestAnimationFrame(() => input.setSelectionRange(target, target));
  }

  return (
    <Input
      {...props}
      ref={inputRef}
      type="tel"
      inputMode="numeric"
      className={cn("tabular", className)}
      value={value}
      onChange={handleChange}
    />
  );
}
