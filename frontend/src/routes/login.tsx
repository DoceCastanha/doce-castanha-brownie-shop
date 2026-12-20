import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, Lock } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { brandButton } from "@/components/brand/BrandButton";
import { CheckerStrip } from "@/components/brand/Checker";
import { Field, TextInput } from "@/components/brand/Field";
import { Logo, Mascot } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";
import { entrar } from "@/lib/auth-client";
import { useAdmin } from "@/store/admin-auth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Acesso administrativo — Doce Castanha" },
      { name: "description", content: "Área restrita da Doce Castanha." },
      { property: "og:title", content: "Acesso administrativo — Doce Castanha" },
      { property: "og:description", content: "Área restrita da Doce Castanha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const admin = useAdmin();
  useEffect(() => { if (admin.status === "admin") void navigate({ to: "/admin" }); }, [admin.status, navigate]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Informe um e-mail válido.");
    if (!password) return setError("Digite a senha.");
    setLoading(true);
    try {
      await entrar(email.trim(), password);
      return void navigate({ to: "/admin" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar agora.");
    }
    setLoading(false);
  };

  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
        <div className="checker absolute -right-16 -top-16 h-64 w-64 opacity-90" aria-hidden />
        <p className="font-display text-sm uppercase">Área restrita</p>
        <div>
          <h1 className="text-7xl uppercase">Bastidores<br />da Doce<br />Castanha.</h1>
          <p className="mt-6 max-w-sm opacity-90">Gerencie produtos, preços e disponibilidade do catálogo.</p>
        </div>
        <div className="w-40 bg-background p-2"><Mascot className="w-full" /></div>
      </div>
      <div className="flex flex-col bg-background">
        <CheckerStrip small className="lg:hidden" />
        <div className="flex flex-1 items-center justify-center p-6">
          <form onSubmit={submit} noValidate className="w-full max-w-md border-2 border-primary bg-white p-8 shadow-block-brown">
            <Logo className="h-16" />
            <h2 className="mt-6 flex items-center gap-2 text-3xl uppercase text-primary"><Lock className="h-6 w-6" /> Entrar</h2>
            <p className="mt-1 text-sm text-muted-foreground">Acesso exclusivo para a administração da loja.</p>
            <div className="mt-6 space-y-4">
              <Field label="E-mail"><TextInput type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Senha"><TextInput type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            </div>
            {error && <p role="alert" className="mt-4 border-2 border-destructive px-3 py-2 text-sm font-bold text-destructive">{error}</p>}
            <button type="submit" disabled={loading} className={cn(brandButton({ size: "lg" }), "mt-6 w-full")}>
              {loading ? <><Loader2 className="h-5 w-5 animate-spin" /> Entrando…</> : "Entrar"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
