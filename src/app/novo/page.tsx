"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import SeletorHorario from "@/components/SeletorHorario";
import Cabecalho from "@/components/Cabecalho";
import OndeComprar from "@/components/OndeComprar";
import PublicacaoTikTok, {
  CONFIG_INICIAL,
  DeclaracaoTikTok,
  paraBanco,
  useCriadorTikTok,
  validarPublicacao,
} from "@/components/PublicacaoTikTok";
import ProdutoTikTokShop, { ANCORA_MAX, ancoraPadrao, useContaShop, type ProdutoShop } from "@/components/ProdutoTikTokShop";
import { HORARIOS_PADRAO, avaliarHorario, proximaHoraCheia, proximosHorariosLivres } from "@/lib/horarios";
import { MAX_MB, carregarHorariosFixos, carregarOcupados, enviarAgendamento, gerarLegendaIA } from "@/lib/agenda-dados";

export default function NovoPage() {
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [link, setLink] = useState("");
  const [tom, setTom] = useState("");
  const [titulo, setTitulo] = useState("");
  const [legenda, setLegenda] = useState("");
  // começa vazio e é preenchido só no navegador, para a data do servidor não brigar com a do cliente
  const [quando, setQuando] = useState<Date | null>(null);
  const [ocupados, setOcupados] = useState<Date[]>([]);
  const [fixos, setFixos] = useState<string[]>(HORARIOS_PADRAO);
  const [duplicando, setDuplicando] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [duracao, setDuracao] = useState<number | null>(null);
  const [publicacao, setPublicacao] = useState(CONFIG_INICIAL);
  const criador = useCriadorTikTok(); // dados atuais da conta TikTok (exigência do TikTok)
  // "shop" = vídeo de afiliado com o link do produto do TikTok Shop (posta pela API do TikTok Shop)
  const [modo, setModo] = useState<"normal" | "shop">("normal");
  const contaShop = useContaShop();
  const [produtoShop, setProdutoShop] = useState<ProdutoShop | null>(null);
  const [ancora, setAncora] = useState("");
  const [gerando, setGerando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Ao abrir: horários fixos, vídeos já agendados e (se veio de "Duplicar") os dados do vídeo original
  useEffect(() => {
    (async () => {
      const supabase = createClient();
      try {
        const [h, oc] = await Promise.all([carregarHorariosFixos(supabase), carregarOcupados(supabase)]);
        setFixos(h.horarios);
        setOcupados(oc);

        const deId = new URLSearchParams(window.location.search).get("de");
        if (deId) {
          const { data } = await supabase
            .from("agendamentos")
            .select("*")
            .eq("id", deId)
            .maybeSingle();
          if (data) {
            setNome(data.produto_nome ?? "");
            setDescricao(data.produto_descricao ?? "");
            setPreco(data.preco ?? "");
            setLink(data.link_produto ?? "");
            setTitulo(data.titulo ?? "");
            setLegenda(data.legenda ?? "");
            setDuplicando(data.produto_nome ?? "vídeo");
            if (data.shop_produto_id) {
              setModo("shop");
              setAncora(data.shop_ancora ?? "");
              setProdutoShop({
                id: data.shop_produto_id,
                titulo: data.produto_nome ?? "",
                imagem: data.shop_produto_imagem ?? null,
                preco: data.preco ?? null,
                comissao: null,
                loja: null,
                link: data.link_produto ?? null,
                disponivel: true,
              });
            }
          }
        }
        setQuando(proximosHorariosLivres(h.horarios, oc, 1)[0] ?? proximaHoraCheia());
      } catch {
        setQuando(proximaHoraCheia());
      }
    })();
  }, []);

  useEffect(() => {
    if (!video) return setPreview("");
    const url = URL.createObjectURL(video);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [video]);

  function escolherProduto(p: ProdutoShop | null) {
    setProdutoShop(p);
    if (!p) return;
    setNome(p.titulo);
    if (p.preco) setPreco(p.preco);
    if (p.link) setLink(p.link);
    setAncora(ancoraPadrao(p.titulo));
  }

  /** O que falta para agendar no modo TikTok Shop (ou null se está tudo certo). */
  function motivoShop(): string | null {
    if (contaShop.carregando) return "Carregando sua conta do TikTok Shop...";
    if (!contaShop.conectado) return "Conecte sua conta do TikTok Shop em Conta TikTok.";
    if (!produtoShop) return "Escolha o produto do TikTok Shop.";
    if (!ancora.trim()) return "Escreva o texto do link do produto.";
    return null;
  }
  const motivoAtual = () => (modo === "shop" ? motivoShop() : validarPublicacao(publicacao, criador, duracao));

  async function gerarLegenda() {
    setErro("");
    if (!nome) return setErro("Preencha o nome do produto antes de gerar a legenda.");
    setGerando(true);
    const r = await gerarLegendaIA({ nome, descricao, preco, link, tom });
    setGerando(false);
    if ("erro" in r) return setErro(r.erro);
    setTitulo(r.titulo);
    setLegenda(r.legenda);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (!video) return setErro("Escolha o vídeo.");
    if (video.size > MAX_MB * 1024 * 1024) return setErro(`O vídeo passa de ${MAX_MB} MB. Comprima antes de enviar.`);
    if (!legenda.trim()) return setErro("Gere ou escreva a legenda.");
    if (!quando) return setErro("Escolha o horário.");
    const av = avaliarHorario(quando, ocupados);
    if (!av.ok) return setErro(`${av.titulo}. ${av.detalhe}`);
    const motivo = motivoAtual();
    if (motivo) return setErro(motivo);

    setSalvando(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      window.location.href = "/login";
      return;
    }

    const falha = await enviarAgendamento(supabase, user.id, video, {
      produto_nome: nome,
      produto_descricao: descricao,
      preco,
      link_produto: link,
      titulo,
      legenda,
      publicar_em: quando,
      publicacao:
        modo === "shop" && produtoShop
          ? {
              shop_produto_id: produtoShop.id,
              shop_ancora: ancora.trim().slice(0, ANCORA_MAX),
              shop_produto_imagem: produtoShop.imagem,
              tiktok_conta: contaShop.nome ?? "TikTok Shop",
            }
          : paraBanco(publicacao, criador),
    });
    if (falha) {
      setSalvando(false);
      return setErro(falha);
    }
    window.location.href = "/";
  }

  return (
    <div className="container">
      <Cabecalho direita={<Link className="btn ghost small" href="/">Voltar</Link>} />
      <div className="pagina-titulo">
        <h1>Novo vídeo</h1>
        <Link className="btn small ghost" href="/lote">Vários de uma vez</Link>
      </div>

      {duplicando && (
        <div className="card aviso-card">
          <strong>Duplicando “{duplicando}”</strong>
          <span className="muted">Produto, preço e legenda foram copiados. Escolha o vídeo novo e o horário.</span>
        </div>
      )}

      <form className="stack" onSubmit={salvar}>
        <div className="card stack">
          <strong>Tipo de vídeo</strong>
          <div className="modo-escolha">
            <button type="button" className={modo === "normal" ? "ativo" : ""} onClick={() => setModo("normal")}>
              <b>Vídeo da loja</b>
              <span>Posta na sua conta TikTok (link na bio)</span>
            </button>
            <button type="button" className={modo === "shop" ? "ativo" : ""} onClick={() => setModo("shop")}>
              <b>🛍 Com produto do TikTok Shop</b>
              <span>Afiliado: o vídeo sai com o link laranja do produto</span>
            </button>
          </div>
        </div>

        {modo === "shop" && (
          <div className="card stack">
            <strong>Produto do TikTok Shop</strong>
            <ProdutoTikTokShop conta={contaShop} escolhido={produtoShop} onEscolher={escolherProduto} />
            {produtoShop && (
              <div>
                <label>Texto do link do produto (aparece no vídeo) *</label>
                <input value={ancora} maxLength={ANCORA_MAX} onChange={(e) => setAncora(e.target.value)} />
                <div className="counter">{ancora.length}/{ANCORA_MAX}</div>
              </div>
            )}
          </div>
        )}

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
            {modo === "shop" ? (
              <div>
                <label>Link do produto (preenchido sozinho)</label>
                <input value={link} onChange={(e) => setLink(e.target.value)} />
              </div>
            ) : (
              <OndeComprar valor={link} onChange={setLink} />
            )}
            <div>
              <label>Tom da legenda</label>
              <input value={tom} onChange={(e) => setTom(e.target.value)} placeholder="Ex.: divertido, elegante, urgente" />
            </div>
          </div>
        </div>

        <div className="card stack">
          <strong>2. Vídeo</strong>
          {/* área de escolher/arrastar o vídeo (o input de arquivo fica escondido dentro do label) */}
          <label
            className="lote-drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) setVideo(f);
            }}
          >
            <input type="file" accept="video/mp4,video/quicktime,video/webm" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
            <span className="lote-drop-ic" aria-hidden>🎬</span>
            <strong>{video ? "Trocar vídeo" : "Clique para escolher o vídeo"}</strong>
            <span className="muted">
              {video ? `${video.name} · ${(video.size / 1024 / 1024).toFixed(1)} MB` : `ou arraste para cá · vertical 9:16, MP4, até ${MAX_MB} MB`}
            </span>
          </label>
          {preview && (
            <video
              className="preview"
              src={preview}
              controls
              muted
              onLoadedMetadata={(e) => setDuracao(e.currentTarget.duration || null)}
            />
          )}
        </div>

        <div className="card stack">
          <div className="item" style={{ alignItems: "center" }}>
            <strong>3. Legenda</strong>
            <button type="button" className="btn small" onClick={gerarLegenda} disabled={gerando}>
              {gerando ? "Gerando..." : legenda ? "↻ Gerar outra" : "✨ Gerar com IA"}
            </button>
          </div>
          <div>
            <label>Legenda + hashtags *</label>
            <textarea maxLength={2200} value={legenda} onChange={(e) => setLegenda(e.target.value)} style={{ minHeight: 160 }} />
            <div className="counter">{legenda.length}/2200</div>
          </div>
        </div>

        <div className="card stack">
          <strong>4. Quando publicar</strong>
          {quando ? (
            <SeletorHorario value={quando} onChange={setQuando} ocupados={ocupados} horarios={fixos} />
          ) : (
            <div className="agenda-carregando" />
          )}
        </div>

        {modo === "shop" ? (
          <div className="card stack">
            <strong>5. Publicação pelo TikTok Shop</strong>
            <p className="muted" style={{ margin: 0 }}>
              {contaShop.nome ? <>Conta: <b>{contaShop.nome}</b>. </> : null}
              No horário marcado, o painel envia o vídeo ao TikTok Shop, espera a análise automática deles e publica
              com o link do produto. Se o TikTok Shop barrar o vídeo, o motivo aparece na lista.
            </p>
          </div>
        ) : (
          <div className="card stack">
            <strong>5. Publicação no TikTok</strong>
            <PublicacaoTikTok criador={criador} valor={publicacao} onChange={setPublicacao} />
          </div>
        )}

        <DeclaracaoTikTok conteudoMarca={modo === "normal" && publicacao.divulgar && publicacao.conteudoMarca} />
        {erro && <p className="error" style={{ margin: 0 }}>{erro}</p>}
        {(() => {
          const motivo = motivoAtual();
          return (
            <>
              {motivo && !erro && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{motivo}</p>}
              <button className="btn" disabled={salvando || !!motivo} title={motivo ?? undefined}>
                {salvando ? "Enviando vídeo..." : "Agendar"}
              </button>
            </>
          );
        })()}
      </form>
    </div>
  );
}
