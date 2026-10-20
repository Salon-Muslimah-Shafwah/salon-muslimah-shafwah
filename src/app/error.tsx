"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="section">
      <h1>Data belum dapat dimuat.</h1>
      <p>Periksa koneksi atau hubungi pengelola salon jika masalah berlanjut.</p>
      <Button onClick={reset}>Coba muat kembali</Button>
    </section>
  );
}
