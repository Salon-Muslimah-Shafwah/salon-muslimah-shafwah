"use client";
import { Button } from "./ui/button";
import { BrandLoader } from "./ui/brand-loader";
export function ResourceState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string;
  retry: () => Promise<void>;
}) {
  if (loading) return <BrandLoader compact label="Sedang memuat data salon..." />;
  if (error)
    return (
      <div role="alert">
        <p>{error}</p>
        <Button variant="outline" onClick={retry}>
          Coba muat kembali
        </Button>
      </div>
    );
  return null;
}
