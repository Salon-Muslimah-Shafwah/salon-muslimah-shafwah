"use client";
import { Button } from "./ui/button";
export function ResourceState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string;
  retry: () => Promise<void>;
}) {
  if (loading) return <p role="status">Sedang memuat data salon...</p>;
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
