"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

// Escolha do produto do TikTok Shop (vitrine do afiliado) que vai no link laranja "Loja ·" do vídeo.

export type ContaShop = {
  carregando: boolean;
  configurado?: boolean;
  conectado: boolean;
  nome?: string | null;
  erro?: string;
};

export type ProdutoShop = {
  id: string;
  titulo: string;
  imagem: string | null;
  preco: string | null;
  comissao: string | null;
  loja: string | null;
  link: string | null;
  disponivel: boolean;
};

export const ANCORA_MAX = 29; // o TikTok Shop pede menos de 30 caracteres

/** Texto do link do produto: começa com o nome do produto, cortado no limite. */
export const ancoraPadrao = (titulo: string) => {
  const t = titulo.replace(/\s+/g, " ").trim();
  return t.length <= ANCORA_MAX ? t : t.slice(0, ANCORA_MAX).replace(/\s+\S*$/, "") || t.slice(0, ANCORA_MAX);
};

/** A loja tem o TikTok Shop conectado? */
export function useContaShop(): ContaShop {
  const [c, setC] = useState<ContaShop>({ carregando: true, conectado: false });
  useEffect(() => {
    fetch("/api/tiktokshop/conta", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setC({ carregando: false, conectado: !!j.conectado, ...j }))
      .catch(() => setC({ carregando: false, conectado: false, erro: "Não consegui falar com o servidor." }));
  }, []);
  return c;
}

type Props = {
  conta: ContaShop;
  escolhido: ProdutoShop | null;
  onEscolher: (p: ProdutoShop | null) => void;
};

export default function ProdutoTikTokShop({ conta, escolhido, onEscolher }: Props) {
  const [produtos, setProdutos] = useState<ProdutoShop[]>([]);
  const [proxima, setProxima] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [link, setLink] = useState("");
  const [adicionando, setAdicionando] = useState(false);
  const [aviso, setAviso] = useState("");

  const carregar = useCallback(async (pagina?: string) => {
    setCarregando(true);
    setErro("");
    try {
      const r = await fetch(`/api/tiktokshop/vitrine${pagina ? `?pagina=${encodeURIComponent(pagina)}` : ""}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Não consegui carregar a vitrine.");
      setProdutos((atual) => (pagina ? [...atual, ...j.produtos] : j.produtos));
      setProxima(j.proxima);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (conta.conectado && !escolhido) carregar();
  }, [conta.conectado, escolhido, carregar]);

  async function adicionar() {
    setAviso("");
    setErro("");
    if (!link.trim()) return setErro("Cole o link do produto.");
    setAdicionando(true);
    const r = await fetch("/api/tiktokshop/vitrine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ link }),
    });
    const j = await r.json().catch(() => ({}));
    setAdicionando(false);
    if (!r.ok) return setErro(j.error || "Não consegui adicionar o produto.");
    setLink("");
    setAviso("Produto adicionado na sua vitrine. Escolha ele na lista abaixo.");
    carregar();
  }

  if (conta.carregando) return <div className="agenda-carregando" style={{ height: 120 }} />;

  if (!conta.conectado) {
    return (
      <div className="tt-aviso">
        <strong>TikTok Shop não conectado</strong>
        <span className="muted">
          {conta.erro || "Conecte sua conta de afiliado do TikTok Shop para o vídeo sair com o link do produto."}
        </span>
        <Link className="btn small" href="/conta">Conectar TikTok Shop</Link>
      </div>
    );
  }

  if (escolhido) {
    return (
      <div className="shop-escolhido">
        {escolhido.imagem ? <img src={escolhido.imagem} alt="" /> : <span className="shop-sem-foto" />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong className="shop-titulo">{escolhido.titulo}</strong>
          <span className="muted">
            {[escolhido.preco, escolhido.comissao && `comissão ${escolhido.comissao}`, escolhido.loja].filter(Boolean).join(" · ")}
          </span>
        </div>
        <button type="button" className="btn small ghost" onClick={() => onEscolher(null)}>Trocar</button>
      </div>
    );
  }

  const termo = busca.trim().toLowerCase();
  const visiveis = termo ? produtos.filter((p) => p.titulo.toLowerCase().includes(termo)) : produtos;

  return (
    <div className="stack">
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div>
          <label>Adicionar produto pelo link do TikTok Shop</label>
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Cole aqui o link copiado no app (Compartilhar → Copiar link)" />
        </div>
        <button type="button" className="btn ghost" onClick={adicionar} disabled={adicionando} style={{ flex: "0 0 auto" }}>
          {adicionando ? "Adicionando..." : "Adicionar"}
        </button>
      </div>
      {aviso && <p style={{ margin: 0, color: "var(--ok)", fontSize: 14 }}>{aviso}</p>}

      <div>
        <label>Ou escolha da sua vitrine</label>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome" />
      </div>

      {erro && <p className="error" style={{ margin: 0 }}>{erro}</p>}

      {produtos.length === 0 && carregando ? (
        <div className="agenda-carregando" style={{ height: 120 }} />
      ) : produtos.length === 0 && !erro ? (
        <p className="muted" style={{ margin: 0 }}>Sua vitrine está vazia. Adicione um produto pelo link acima.</p>
      ) : (
        <div className="shop-grade">
          {visiveis.map((p) => (
            <button
              type="button"
              key={p.id}
              className="shop-produto"
              disabled={!p.disponivel}
              title={p.disponivel ? "Usar este produto" : "Produto indisponível (sem estoque ou fora da vitrine)"}
              onClick={() => onEscolher(p)}
            >
              {p.imagem ? <img src={p.imagem} alt="" loading="lazy" /> : <span className="shop-sem-foto" />}
              <span className="shop-titulo">{p.titulo}</span>
              <span className="shop-info">
                {p.preco && <b>{p.preco}</b>}
                {p.comissao && <span className="shop-comissao">{p.comissao}</span>}
              </span>
              {!p.disponivel && <span className="muted" style={{ fontSize: 12 }}>Indisponível</span>}
            </button>
          ))}
        </div>
      )}
      {proxima && !termo && (
        <button type="button" className="btn small ghost" onClick={() => carregar(proxima)} disabled={carregando}>
          {carregando ? "Carregando..." : "Ver mais produtos"}
        </button>
      )}
    </div>
  );
}
