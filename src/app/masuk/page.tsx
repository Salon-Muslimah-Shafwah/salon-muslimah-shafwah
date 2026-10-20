import { AuthForm } from "@/components/auth-form";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ lanjut?: string; terdaftar?: string }>;
}) {
  const params = await searchParams;
  return <AuthForm returnTo={params.lanjut} registered={params.terdaftar === "1"} />;
}
