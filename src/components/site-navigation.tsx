"use client";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { NavLink } from "./nav-link";

export function SiteNavigation() {
  const [open, setOpen] = useState(false);
  const navigation = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !navigation.current?.contains(event.target))
        setOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);
  return (
    <nav className="site-navigation" aria-label="Navigasi utama" ref={navigation}>
      <button
        className="nav-toggle"
        type="button"
        aria-label="Menu"
        ref={toggle}
        aria-expanded={open}
        aria-controls="site-links"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        <span>Menu</span>
      </button>
      <div className="nav-links" id="site-links" data-open={open}>
        <NavLink href="/" onClick={() => setOpen(false)}>
          Beranda
        </NavLink>
        <NavLink href="/layanan" onClick={() => setOpen(false)}>
          Perawatan
        </NavLink>
        <NavLink href="/akun" onClick={() => setOpen(false)}>
          Akun saya
        </NavLink>
      </div>
      <NavLink href="/reservasi" className="button nav-reserve" onClick={() => setOpen(false)}>
        Reservasi
      </NavLink>
    </nav>
  );
}
