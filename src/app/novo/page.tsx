"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const MAX_MB = 50; // limite padrão de arquivo do Supabase (plano Free)

function proximaHoraCheia() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  // formato aceito pelo input datetime-local (horário local do navegador)
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function NovoPage() {
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [link, setLink] = useState("");
  const [tom, setTom] = useState("");
  const [titulo, setTitulo] = useState("");
  const [legenda, setLegenda] = useState("");
  const [quando, setQuando] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [gerando, setGerando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => setQuando(proximaHoraCheia()), []);
  useEffect(() => {
    if (!video) return setPreview("");
    const url = URL.createObjectURL(video);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [video]);

  async function gerarLegenda() {
    setErro("");
    if (!nome) return setErro("Preencha o nome do produto antes de gerar a legenda.");
    setGerando(true);
    const r = await fetch("/api/legenda", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, descricao, preco, link, tom }),
    });
    const j = await r.json();
    setGerando(false);
    if (!r.ok) return setErro(j.error ?? "Erro ao gerar legenda");
    setTitulo(j.titulo);
    setLegenda(j.legenda);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (!video) return setErro("Escolha o vídeo.");
    if (video.size > MAX_MB * 1024 * 1024) return setErro(`O vídeo passa de ${MAX_MB} MB. Comprima antes de enviar.`);
    if (!legenda.trim()) return setErro("Gere ou escreva a legenda.");
    const data = new Date(quando);
    if (isNaN(data.getTime()) || data.getTime() < Date.now() + 5 * 60 * 1000)
      return setErro("Escolha um horário pelo menos 5 minutos no futuro.");

    setSalvando(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      window.location.href = "/login";
      return;
    }

    const ext = video.name.split(".").pop()?.toLowerCase() || "mp4";
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from("videos").upload(path, video, { contentType: video.type || "video/mp4" });
    if (up.error) {
      setSalvando(false);
      return setErro(`Falha no upload: ${up.error.message}`);
    }

    const { error } = await supabase.from("agendamentos").insert({
      produto_nome: nome,
      produto_descricao: descricao || null,
      preco: preco || null,
      link_produto: link || null,
      video_path: path,
      titulo: titulo || null,
      legenda,
      publicar_em: data.toISOString(),
    });
    if (error) {
      await supabase.storage.from("videos").remove([path]);
      setSalvando(false);
      return setErro(`Falha ao salvar: ${error.message}`);
    }
    window.location.href = "/";
  }

  return (
    <div className="container">
      <div className="topbar">
        <h1>Novo vídeo</h1>
        <Link className="btn ghost" href="/">Voltar</Link>
      </div>

      <form className="stack" onSubmit={salvar}>
        <div className="card stack">
          <strong>1. Produto</strong>
          <div className="row">
            <div>
              <label>Nome do produto *</label>
              <input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Conjunto de renda preto" />
            </div>
            <div>
              <label>Preço</label>
              <input value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="Ex.: R$ 89,90" />
            </div>
          </div>
          <div>
            <label>Descrição / diferenciais</label>
            <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Tecido, tamanhos, cores, promoção, frete..." />
          </div>
          <div className="row">
            <div>
              <label>Onde comprar (link ou “link na bio”)</label>
              <input value={link} onChange={(e) => setLink(e.target.value)} />
            </div>
            <div>
              <label>Tom da legenda</label>
              <input value={tom} onChange={(e) => setTom(e.target.value)} placeholder="Ex.: divertido, elegante, urgente" />
            </div>
          </div>
        </div>

        <div className="card stack">
          <strong>2. Vídeo</strong>
          <input type="file" accept="video/mp4,video/quicktime,video/webm" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
          <span className="muted" style={{ fontSize: 13 }}>Vertical 9:16, MP4, até {MAX_MB} MB.</span>
          {preview && <video className="preview" src={preview} controls muted />}
        </div>

        <div className="card stack">
          <div className="item" style={{ alignItems: "center" }}>
            <strong>3. Legenda</strong>
            <button type="button" className="btn small" onClick={gerarLegenda} disabled={gerando}>
              {gerando ? "Gerando..." : legenda ? "↻ Gerar outra" : "✨ Gerar com IA"}
            </button>
          </div>
          <div>
            <label>Título (até 90 caracteres)</label>
            <input maxLength={90} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div>
            <label>Legenda + hashtags *</label>
            <textarea maxLength={2200} value={legenda} onChange={(e) => setLegenda(e.target.value)} style={{ minHeight: 160 }} />
            <div className="counter">{legenda.length}/2200</div>
          </div>
        </div>

        <div className="card stack">
          <strong>4. Quando publicar</strong>
          <input type="datetime-local" required value={quando} onChange={(e) => setQuando(e.target.value)} />
        </div>

        {erro && <p className="error" style={{ margin: 0 }}>{erro}</p>}
        <button className="btn" disabled={salvando}>{salvando ? "Enviando vídeo..." : "Agendar"}</button>
      </form>
    </div>
  );
}
