import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { Boxes, ClipboardList, ExternalLink, LayoutDashboard, Loader2, LogOut, Package, Settings2 } from "lucide-react";
import { useEffect } from "react";
import { CheckerStrip } from "@/components/brand/Checker";
import { Logo } from "@/components/brand/Logo";
import { sair } from "@/lib/auth-client";
import { useAdmin } from "@/store/admin-auth";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel — Doce Castanha" },
      { name: "description", content: "Painel administrativo da Doce Castanha." },
      { property: "og:title", content: "Painel — Doce Castanha" },
      { property: "og:description", content: "Painel administrativo da Doce Castanha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  ssr: false,
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { to: "/admin/produtos", label: "Produtos", icon: Package, exact: false },
  { to: "/admin/estoque", label: "Estoque", icon: Boxes, exact: false },
  { to: "/admin/pedidos", label: "Pedidos", icon: ClipboardList, exact: false },
  { to: "/admin/loja", label: "Loja e tema", icon: Settings2, exact: false },
] as const;

function AdminLayout() {
  const admin = useAdmin();
  const navigate = useNavigate();
  const logout = async () => sair();
  useEffect(() => {
    if (admin.status === "signed-out") void navigate({ to: "/login" });
  }, [admin.status, navigate]);
  if (admin.status !== "admin") {
    return <div className="grid min-h-screen place-items-center text-primary"><Loader2 className="h-8 w-8 animate-spin" aria-label="Verificando acesso" /></div>;
  }
  return (
    <div className="min-h-screen bg-muted/40 lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="flex flex-col bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-screen">
        <div className="cursor-pointer flex items-center justify-between gap-3 p-4 lg:block">
          <Link to="/admin" className="inline-block bg-background p-2"><Logo className="h-10 lg:h-14" /></Link>
          <button type="button" onClick={async () => { await logout(); void navigate({ to: "/login" }); }} className="inline-flex items-center gap-2 text-sm lg:hidden"><LogOut className="h-4 w-4" /> Sair</button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pt-4" aria-label="Painel">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.exact }}
              className="flex shrink-0 items-center gap-3 px-3 py-2.5 font-display text-sm uppercase hover:bg-sidebar-accent data-[status=active]:bg-sidebar-primary data-[status=active]:text-sidebar-primary-foreground">
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
          <a href="/" target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-3 px-3 py-2.5 font-display text-sm uppercase hover:bg-sidebar-accent"><ExternalLink className="h-4 w-4" /> Ver loja</a>
        </nav>
        <div className="cursor-pointer mt-auto hidden border-t border-sidebar-border p-4 text-xs lg:block">
          <p className="truncate opacity-80">{admin.email}</p>
          <button type="button" onClick={async () => { await logout(); void navigate({ to: "/login" }); }} className="mt-3 inline-flex items-center gap-2 font-display uppercase hover:underline"><LogOut className="h-4 w-4" /> Sair</button>
        </div>
        <CheckerStrip small className="hidden opacity-70 lg:block" />
      </aside>
      <main className="min-w-0 p-4 sm:p-8"><Outlet /></main>
    </div>
  );
}
