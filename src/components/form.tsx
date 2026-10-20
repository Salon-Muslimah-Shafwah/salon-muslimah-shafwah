"use client";
import { useState } from "react";
import { useForm, type FieldValues, type DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ZodType } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
type Field<T> = {
  name: Extract<keyof T, string>;
  label: string;
  type?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
};
export function Form<T extends FieldValues>({
  schema,
  fields,
  defaults,
  submit,
  label = "Simpan",
}: {
  schema: ZodType<T, FieldValues>;
  fields: Field<T>[];
  defaults?: DefaultValues<T>;
  submit: (values: T) => Promise<void>;
  label?: string;
}) {
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FieldValues, unknown, T>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  return (
    <form
      className="form"
      onSubmit={handleSubmit(async (values: T) => {
        setMessage("");
        try {
          await submit(values);
          setMessage("Berhasil disimpan.");
        } catch (error) {
          setMessage(error instanceof Error ? error.message : "Gagal menyimpan data.");
        }
      })}
    >
      {fields.map((field) => (
        <label key={field.name}>
          {field.label}
          {field.options ? (
            <select {...register(field.name)}>
              {field.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : (
            <Input
              type={field.type ?? "text"}
              min={field.min}
              max={field.max}
              step={field.step}
              autoComplete={
                field.type === "password"
                  ? "current-password"
                  : field.type === "email"
                    ? "email"
                    : undefined
              }
              {...register(field.name, field.type === "number" ? { valueAsNumber: true } : {})}
            />
          )}
          {errors[field.name] && (
            <span className="field-error">
              {String(errors[field.name]?.message ?? "Data tidak valid.")}
            </span>
          )}
        </label>
      ))}
      {message && <p role="status">{message}</p>}
      <Button disabled={isSubmitting} type="submit">
        {isSubmitting ? "Menyimpan..." : label}
      </Button>
    </form>
  );
}
