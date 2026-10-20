import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { listCustomers, createCustomer } from "@/server/services/customers";
import { customerSchema } from "@/lib/validation";
export function GET(request: NextRequest) {
  return response(async () =>
    listCustomers(await requireActor(), request.nextUrl.searchParams.get("q")?.slice(0, 100) ?? ""),
  );
}
export function POST(request: NextRequest) {
  return response(async () =>
    createCustomer(await requireActor(), await input(request, customerSchema)),
  );
}
