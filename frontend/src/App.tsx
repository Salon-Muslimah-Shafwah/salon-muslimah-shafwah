import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import seoPages from "./seo-pages.json";
import { FullPageLoader } from "@/components/full-page-loader";
import { AppShell } from "@/components/layout/app-shell";
import { LoginPage } from "@/features/auth/login-page";
import { RequireAuth } from "@/features/auth/require-auth";
import { KasirPage } from "@/features/kasir/kasir-page";
import { MemberDetailPage } from "@/features/member/member-detail-page";
import { MemberListPage } from "@/features/member/member-list-page";

// Recharts cukup besar; dimuat hanya saat Dashboard dibuka supaya Kasir tetap ringan.
const DashboardPage = lazy(() =>
  import("@/features/dashboard/dashboard-page").then((m) => ({ default: m.DashboardPage })),
);

const KomisiPage = lazy(() =>
  import("@/features/komisi/komisi-page").then((m) => ({ default: m.KomisiPage })),
);

const MenuPage = lazy(() =>
  import("@/features/menu/menu-page").then((m) => ({ default: m.MenuPage })),
);

const ReservasiPage = lazy(() =>
  import("@/features/reservasi/reservasi-page").then((m) => ({ default: m.ReservasiPage })),
);

// Formulir publik dimuat terpisah supaya pelanggan tidak mengunduh kode Kasir/Dashboard.
const PublicReservationPage = lazy(() =>
  import("@/features/reservasi/public-page").then((m) => ({
    default: m.PublicReservationPage,
  })),
);

const BerandaPage = lazy(() =>
  import("@/features/beranda/beranda-page").then((m) => ({ default: m.BerandaPage })),
);

const LayananPage = lazy(() =>
  import("@/features/layanan/layanan-page").then((m) => ({ default: m.LayananPage })),
);

const KonfirmasiPage = lazy(() =>
  import("@/features/reservasi/confirmation-page").then((m) => ({ default: m.ConfirmationPage })),
);

const TutupKasirPage = lazy(() =>
  import("@/features/tutup-kasir/tutup-kasir-page").then((m) => ({ default: m.TutupKasirPage })),
);

const GajiPage = lazy(() =>
  import("@/features/gaji/gaji-page").then((m) => ({ default: m.GajiPage })),
);

const StylistPage = lazy(() =>
  import("@/features/stylist/stylist-page").then((m) => ({ default: m.StylistPage })),
);

const WhatsappPage = lazy(() =>
  import("@/features/whatsapp/whatsapp-page").then((m) => ({ default: m.WhatsappPage })),
);

export function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.replace(/(.)\/$/, "$1");
    const page = seoPages[path as keyof typeof seoPages];
    if (!page) return;
    document.title = page.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", page.description);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", page.title);
    document
      .querySelector('meta[property="og:description"]')
      ?.setAttribute("content", page.description);
    const origin = document
      .querySelector('meta[name="shafwah-seo-origin"]')
      ?.getAttribute("content");
    if (origin) {
      document.querySelector('link[rel="canonical"]')?.setAttribute("href", `${origin}${path}`);
      document
        .querySelector('meta[property="og:url"]')
        ?.setAttribute("content", `${origin}${path}`);
    }
  }, [pathname]);
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Suspense fallback={<FullPageLoader />}>
            <BerandaPage />
          </Suspense>
        }
      />
      <Route
        path="/layanan"
        element={
          <Suspense fallback={<FullPageLoader label="Memuat daftar layanan…" />}>
            <LayananPage />
          </Suspense>
        }
      />
      <Route
        path="/konfirmasi/:token"
        element={
          <Suspense fallback={<FullPageLoader label="Memuat reservasi…" />}>
            <KonfirmasiPage />
          </Suspense>
        }
      />
      <Route path="/masuk" element={<LoginPage />} />
      <Route
        path="/janji-temu"
        element={
          <Suspense fallback={<FullPageLoader label="Memuat formulir reservasi…" />}>
            <PublicReservationPage />
          </Suspense>
        }
      />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/kasir" element={<KasirPage />} />
          <Route
            path="/reservasi"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat reservasi…" />}>
                <ReservasiPage />
              </Suspense>
            }
          />
          <Route path="/member" element={<MemberListPage />} />
          <Route
            path="/tutup-kasir"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat tutup kasir…" />}>
                <TutupKasirPage />
              </Suspense>
            }
          />
          <Route path="/member/:id" element={<MemberDetailPage />} />
          <Route
            path="/komisi"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat rekap komisi…" />}>
                <KomisiPage />
              </Suspense>
            }
          />
          <Route
            path="/gaji"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat penggajian…" />}>
                <GajiPage />
              </Suspense>
            }
          />
          <Route
            path="/menu"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat menu & harga…" />}>
                <MenuPage />
              </Suspense>
            }
          />
          <Route
            path="/stylist"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat stylist…" />}>
                <StylistPage />
              </Suspense>
            }
          />
          <Route
            path="/whatsapp"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat WhatsApp…" />}>
                <WhatsappPage />
              </Suspense>
            }
          />
          <Route
            path="/dashboard"
            element={
              <Suspense fallback={<FullPageLoader label="Memuat dashboard…" />}>
                <DashboardPage />
              </Suspense>
            }
          />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
