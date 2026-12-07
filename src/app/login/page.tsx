"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import capa from "@/assets/capa-fortech.png";
import claquete from "@/assets/claquete.png";

// Chave usada para lembrar o e-mail neste aparelho ("Lembrar de mim")
const CHAVE_EMAIL = "fortech-email-lembrado";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [lembrar, setLembrar] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(false);

  // Ao abrir a tela, preenche o e-mail se a pessoa marcou "Lembrar de mim" antes
  useEffect(() => {
    const salvo = localStorage.getItem(CHAVE_EMAIL);
    if (salvo) {
      setEmail(salvo);
      setLembrar(true);
    }
  }, []);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setAviso("");
    setCarregando(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    setCarregando(false);
    if (error) {
      setErro("E-mail ou senha inválidos.");
      return;
    }
    if (lembrar) localStorage.setItem(CHAVE_EMAIL, email);
    else localStorage.removeItem(CHAVE_EMAIL);
    window.location.href = "/";
  }

  function esqueciSenha(e: React.MouseEvent) {
    e.preventDefault();
    setErro("");
    setAviso("As contas são criadas pela Fortech. Fale com o suporte para redefinir sua senha.");
  }

  return (
    <main className="auth">
      {/* Fundo desfocado para preencher as laterais em telas largas */}
      <Image src={capa} alt="" fill sizes="100vw" quality={40} className="auth-fundo" aria-hidden />

      <div className="auth-poster">
        <Image
          src={capa}
          alt="Fortech — Automação TikTok"
          fill
          priority
          placeholder="blur"
          sizes="(max-width: 600px) 100vw, 680px"
          className="auth-capa"
        />

        <form className="auth-card" onSubmit={entrar}>
          <Image src={claquete} alt="" className="auth-icone" priority />
          <h1>Acesse sua conta</h1>

          <div className="auth-campo">
            <IconeUsuario />
            <input
              type="email"
              aria-label="E-mail"
              autoComplete="email"
              placeholder="Seu e-mail"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="auth-campo">
            <IconeCadeado />
            <input
              type={verSenha ? "text" : "password"}
              aria-label="Senha"
              autoComplete="current-password"
              placeholder="Senha"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
            <button
              type="button"
              className="auth-olho"
              onClick={() => setVerSenha((v) => !v)}
              aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
            >
              {verSenha ? <IconeOlho /> : <IconeOlhoFechado />}
            </button>
          </div>

          {erro && <p className="auth-msg auth-msg-erro">{erro}</p>}
          {aviso && <p className="auth-msg">{aviso}</p>}

          <button className="auth-btn" disabled={carregando}>
            {carregando ? "Entrando..." : "Entrar"}
            {!carregando && <IconeSeta />}
          </button>

          <div className="auth-linha">
            <label className="auth-lembrar">
              <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
              Lembrar de mim
            </label>
            <a href="#" className="auth-esqueci" onClick={esqueciSenha}>
              Esqueci minha senha
            </a>
          </div>
        </form>
      </div>
    </main>
  );
}

/* ---------- Ícones (SVG simples, sem biblioteca) ---------- */
const svg = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function IconeUsuario() {
  return (
    <svg {...svg} className="auth-ic">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
  );
}
function IconeCadeado() {
  return (
    <svg {...svg} className="auth-ic">
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.7" r="1.2" />
    </svg>
  );
}
function IconeOlho() {
  return (
    <svg {...svg}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function IconeOlhoFechado() {
  return (
    <svg {...svg}>
      <path d="M2 12s3.6-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.1-1.6" />
      <path d="M9.9 14.1a3 3 0 0 0 4.2-4.2" />
      <path d="M3 3l18 18" />
    </svg>
  );
}
function IconeSeta() {
  return (
    <svg {...svg} width={20} height={20} strokeWidth={2.2}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
