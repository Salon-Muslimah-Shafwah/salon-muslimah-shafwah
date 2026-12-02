import { Navigate, Route, Routes } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { LoginPage } from "@/features/auth/login-page";
import { RequireAuth } from "@/features/auth/require-auth";
import { KasirPage } from "@/features/kasir/kasir-page";
import { MemberDetailPage } from "@/features/member/member-detail-page";
import { MemberListPage } from "@/features/member/member-list-page";

export function App() {
  return (
    <Routes>
      <Route path="/masuk" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/kasir" element={<KasirPage />} />
          <Route path="/member" element={<MemberListPage />} />
          <Route path="/member/:id" element={<MemberDetailPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/kasir" replace />} />
    </Routes>
  );
}
