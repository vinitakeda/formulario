"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { asset, site } from "@/lib/site";

const links = [
  { href: "#sobre", label: "Sobre", number: "01" },
  { href: "#servicos", label: "Serviços", number: "02" },
  { href: "#metodo", label: "Método", number: "03" },
  { href: "#faq", label: "Dúvidas", number: "04" },
];

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <a href="#inicio" onClick={onClick} className="group flex items-center gap-4" aria-label="Vinicius Takeda, início">
      <span className="flex h-12 w-12 items-center justify-center transition">
        <Image src={asset("/marca-dagua.png")} alt="" width={2457} height={2456} priority className="h-12 w-12 object-contain" />
      </span>
      <span>
        <span className="block font-serif text-2xl leading-none">Vinicius Takeda</span>
        <span className="mt-1.5 block text-[9px] tracking-[0.32em] text-creme/50 uppercase">{site.role}</span>
      </span>
    </a>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <>
      {/* Navegação lateral no desktop */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-72 flex-col justify-between border-r border-white/10 bg-navy-950 p-8 lg:flex">
        <Brand />

        <nav aria-label="Principal">
          <p className="mb-6 text-[10px] font-medium tracking-[0.3em] text-creme/35 uppercase">Navegação</p>
          <ul className="space-y-1">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="group flex items-baseline gap-4 border-b border-white/10 py-4 font-serif text-2xl text-creme/75 transition hover:border-teal-300 hover:pl-2 hover:text-creme"
                >
                  <span className="font-sans text-[10px] tracking-widest text-teal-300">{link.number}</span>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="text-sm leading-relaxed text-creme/55">Tem um projeto em mente?</p>
          <a
            href="#agendar"
            className="btn-agendar group mt-3 flex items-center justify-between px-5 py-4 text-sm font-medium"
          >
            Agendar reunião
            <span className="btn-agendar-arrow text-lg" aria-hidden="true">
              ↗
            </span>
          </a>
          <a
            href="#minhas-reunioes"
            className="mt-4 block text-center text-sm text-creme/60 underline underline-offset-4 transition hover:text-creme"
          >
            Entrar / Minhas reuniões
          </a>
          <a href={`mailto:${site.email}`} className="mt-5 block truncate text-xs text-creme/45 hover:text-creme">
            {site.email}
          </a>
        </div>
      </aside>

      {/* Navegação no celular e tablet */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-navy-950 lg:hidden">
        <div className="flex h-20 items-center justify-between px-5 sm:px-8">
          <Brand onClick={() => setOpen(false)} />
          <button
            type="button"
            className="flex h-11 items-center gap-3 border border-white/20 px-4 text-xs tracking-widest uppercase"
            aria-expanded={open}
            aria-controls="menu-mobile"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Fechar" : "Menu"}
            <span aria-hidden="true" className="text-base">
              {open ? "×" : "+"}
            </span>
          </button>
        </div>

        {open && (
          <nav id="menu-mobile" aria-label="Menu móvel" className="border-t border-white/10 px-5 pb-8 sm:px-8">
            <ul>
              {links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="flex items-baseline gap-4 border-b border-white/10 py-5 font-serif text-3xl"
                  >
                    <span className="font-sans text-[10px] tracking-widest text-teal-300">{link.number}</span>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href="#agendar"
              onClick={() => setOpen(false)}
              className="btn-agendar mt-6 flex items-center justify-between px-5 py-4 font-medium"
            >
              Agendar reunião
              <span className="btn-agendar-arrow" aria-hidden="true">
                ↗
              </span>
            </a>
            <a
              href="#minhas-reunioes"
              onClick={() => setOpen(false)}
              className="mt-4 block text-center text-sm text-creme/65 underline underline-offset-4"
            >
              Entrar / Minhas reuniões
            </a>
          </nav>
        )}
      </header>
    </>
  );
}
