import { AuthForm } from "@/components/auth-form";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ lanjut?: string }>;
}) {
  return <AuthForm register returnTo={(await searchParams).lanjut} />;
}
