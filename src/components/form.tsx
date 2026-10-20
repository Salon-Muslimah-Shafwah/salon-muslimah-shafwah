"use client";

import { useId, useState } from "react";
import { useForm, type FieldValues, type DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import type { ZodType } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Field<T> = {
  name: Extract<keyof T, string>;
  label: string;
  type?: string;
  autoComplete?: string;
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
  const formId = useId();
  const [notice, setNotice] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [visiblePasswords, setVisiblePasswords] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FieldValues, unknown, T>({ resolver: zodResolver(schema), defaultValues: defaults });

  return (
    <form
      className="form"
      aria-busy={isSubmitting}
      onSubmit={handleSubmit(async (values) => {
        setNotice(null);
        try {
          await submit(values);
          setNotice({ kind: "success", message: "Berhasil disimpan." });
        } catch (error) {
          setNotice({
            kind: "error",
            message:
              error instanceof Error
                ? error.message
                : "Gagal menyimpan data. Silakan coba kembali.",
          });
        }
      })}
    >
      <fieldset className="form-controls" disabled={isSubmitting}>
        {fields.map((field) => {
          const id = `${formId}-${field.name}`;
          const errorId = `${id}-error`;
          const invalid = !!errors[field.name];
          const passwordVisible = visiblePasswords.includes(field.name);
          return (
            <div className="field" key={field.name}>
              {field.type === "checkbox" ? (
                <label className="checkbox-label" htmlFor={id}>
                  <Input
                    type="checkbox"
                    id={id}
                    aria-invalid={invalid}
                    aria-describedby={invalid ? errorId : undefined}
                    {...register(field.name)}
                  />
                  <span>{field.label}</span>
                </label>
              ) : (
                <>
                  <label htmlFor={id}>{field.label}</label>
                  {field.options ? (
                    <select
                      id={id}
                      aria-invalid={invalid}
                      aria-describedby={invalid ? errorId : undefined}
                      {...register(field.name)}
                    >
                      {field.options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="input-control">
                      <Input
                        id={id}
                        type={
                          field.type === "password" && passwordVisible
                            ? "text"
                            : (field.type ?? "text")
                        }
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        aria-invalid={invalid}
                        aria-describedby={invalid ? errorId : undefined}
                        autoComplete={
                          field.autoComplete ??
                          (field.type === "password"
                            ? "current-password"
                            : field.type === "email"
                              ? "email"
                              : undefined)
                        }
                        {...register(
                          field.name,
                          field.type === "number" ? { valueAsNumber: true } : {},
                        )}
                      />
                      {field.type === "password" && (
                        <button
                          type="button"
                          className="password-toggle"
                          aria-label={
                            passwordVisible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                          }
                          aria-pressed={passwordVisible}
                          onClick={() =>
                            setVisiblePasswords(
                              passwordVisible
                                ? visiblePasswords.filter((name) => name !== field.name)
                                : [...visiblePasswords, field.name],
                            )
                          }
                        >
                          {passwordVisible ? (
                            <EyeOff size={19} aria-hidden="true" />
                          ) : (
                            <Eye size={19} aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
              {invalid && (
                <span className="field-error" id={errorId}>
                  {String(errors[field.name]?.message ?? "Periksa kembali data ini.")}
                </span>
              )}
            </div>
          );
        })}
        <Button disabled={isSubmitting} type="submit" aria-busy={isSubmitting}>
          {isSubmitting && <LoaderCircle size={17} className="spinner" aria-hidden="true" />}
          {isSubmitting ? "Memproses..." : label}
        </Button>
      </fieldset>
      {notice && (
        <p
          className={notice.kind === "error" ? "form-error" : "form-success"}
          role={notice.kind === "error" ? "alert" : "status"}
        >
          {notice.message}
        </p>
      )}
    </form>
  );
}
