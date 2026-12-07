"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setCarregando(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    setCarregando(false);
    if (error) {
      setErro("E-mail ou senha inválidos.");
      return;
    }
    window.location.href = "/";
  }

  return (
    <div className="container">
      <form className="card stack login" onSubmit={entrar}>
        <h1 style={{ margin: 0, fontSize: 20 }}>
          Agenda <span style={{ color: "var(--accent)" }}>TikTok</span>
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          {process.env.NEXT_PUBLIC_NOME_LOJA ?? "Entre para agendar seus vídeos"}
        </p>
        <div>
          <label>E-mail</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label>Senha</label>
          <input type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </div>
        {erro && <p className="error" style={{ margin: 0 }}>{erro}</p>}
        <button className="btn" disabled={carregando}>{carregando ? "Entrando..." : "Entrar"}</button>
      </form>
    </div>
  );
}
