"use client";
import { useState } from "react";
import { logout } from "@/features/auth/api";
import { Button } from "./ui/button";
export function LogoutButton() {
  const [error, setError] = useState("");
  return (
    <div>
      <Button variant="outline" onClick={() => logout().catch((error) => setError(error.message))}>
        Keluar
      </Button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
