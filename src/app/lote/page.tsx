"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import SeletorHorario from "@/components/SeletorHorario";
import Cabecalho from "@/components/Cabecalho";
import PublicacaoTikTok, {
  CONFIG_INICIAL,
  DeclaracaoTikTok,
  paraBanco,
  useCriadorTikTok,
  validarPublicacao,
} from "@/components/PublicacaoTikTok";
import {
  HORARIOS_PADRAO,
  avaliarHorario,
  formatarExtenso,
  proximaHoraCheia,
  proximosHorariosLivres,
  textoRelativo,
} from "@/lib/horarios";
import { MAX_MB, carregarHorariosFixos, carregarOcupados, enviarAgendamento, gerarLegendaIA } from "@/lib/agenda-dados";

// Vários vídeos de uma vez: os horários são preenchidos sozinhos (horários fixos da loja)
// e as legendas podem ser geradas todas com um clique.

const MAX_VIDEOS = 10;
const ESPERA_IA_MS = 4500; // plano grátis do Gemini: ~15 pedidos por minuto, então 1 a cada 4,5 s

type Item = {
  id: string;
  arquivo: File;
  preview: string;
  nome: string;
  preco: string;
  descricao: string;
  titulo: string;
  legenda: string;
  quando: Date;
  abrirHorario: boolean;
  gerando: boolean;
  estado: "novo" | "enviando" | "ok" | "erro";
  erro: string;
  duracao: number | null; // segundos, lido do próprio vídeo
};

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function LotePage() {
  const [itens, setItens] = useState<Item[]>([]);
  const [link, setLink] = useState("");
  const [tom, setTom] = useState("");
  const [fixos, setFixos] = useState<string[]>(HORARIOS_PADRAO);
  const [ocupados, setOcupados] = useState<Date[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [progressoIA, setProgressoIA] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [arrastando, setArrastando] = useState(false);
  const [publicacao, setPublicacao] = useState(CONFIG_INICIAL);
  const criador = useCriadorTikTok(); // dados atuais da conta TikTok (exigência do TikTok)

  // guarda sempre a lista mais recente, para as rotinas que demoram (IA, envio) lerem o estado atual
  const itensRef = useRef(itens);
  itensRef.current = itens;

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const [h, oc] = await Promise.all([carregarHorariosFixos(supabase), carregarOcupados(supabase)]);
      setFixos(h.horarios);
      setOcupados(oc);
      setCarregado(true);
    })();
    // libera a memória das prévias dos vídeos ao sair da tela
    return () => itensRef.current.forEach((i) => URL.revokeObjectURL(i.preview));
  }, []);

  function atualizar(id: string, mudanca: Partial<Item>) {
    setItens((lista) => lista.map((i) => (i.id === id ? { ...i, ...mudanca } : i)));
  }

  /** horários ocupados vistos por um item: os do banco + os dos outros itens desta tela */
  function ocupadosPara(id: string) {
    return [...ocupados, ...itens.filter((i) => i.id !== id && i.estado !== "ok").map((i) => i.quando)];
  }

  function adicionarArquivos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErro("");
    const avisos: string[] = [];
    const grandes = Array.from(files).filter((f) => f.size > MAX_MB * 1024 * 1024);
    if (grandes.length) avisos.push(`${grandes.length} vídeo(s) passam de ${MAX_MB} MB e ficaram de fora.`);
    const vagas = MAX_VIDEOS - itens.length;
    const aceitos = Array.from(files).filter((f) => f.size <= MAX_MB * 1024 * 1024);
    if (aceitos.length > vagas) avisos.push(`Máximo de ${MAX_VIDEOS} vídeos por vez: ${aceitos.length - vagas} ficaram de fora.`);
    const novos = aceitos.slice(0, Math.max(vagas, 0));
    setAviso(avisos.join(" "));

    const jaUsados = [...ocupados, ...itens.map((i) => i.quando)];
    const horarios = proximosHorariosLivres(fixos, jaUsados, novos.length);
    setItens((lista) => [
      ...lista,
      ...novos.map((f, k) => ({
        id: crypto.randomUUID(),
        arquivo: f,
        preview: URL.createObjectURL(f),
        nome: "",
        preco: "",
        descricao: "",
        titulo: "",
        legenda: "",
        quando: horarios[k] ?? proximaHoraCheia(),
        abrirHorario: false,
        gerando: false,
        estado: "novo" as const,
        erro: "",
        duracao: null,
      })),
    ]);
  }

  function remover(id: string) {
    const item = itens.find((i) => i.id === id);
    if (item) URL.revokeObjectURL(item.preview);
    setItens((lista) => lista.filter((i) => i.id !== id));
  }

  function redistribuir() {
    setErro("");
    const pendentes = itens.filter((i) => i.estado !== "ok");
    // os já agendados nesta tela contam como ocupados; os pendentes recebem horários novos
    const jaUsados = [...ocupados, ...itens.filter((i) => i.estado === "ok").map((i) => i.quando)];
    const horarios = proximosHorariosLivres(fixos, jaUsados, pendentes.length);
    setItens((lista) => {
      let k = 0;
      return lista.map((i) => (i.estado === "ok" ? i : { ...i, quando: horarios[k++] ?? i.quando }));
    });
  }

  /** gera a legenda de um item; devolve "limite" se a IA bateu no limite do plano grátis */
  async function gerar(id: string): Promise<"ok" | "erro" | "limite"> {
    const item = itensRef.current.find((i) => i.id === id);
    if (!item) return "erro";
    if (!item.nome.trim()) {
      atualizar(id, { erro: "Preencha o nome do produto para gerar a legenda." });
      return "erro";
    }
    atualizar(id, { gerando: true, erro: "" });
    const r = await gerarLegendaIA({ nome: item.nome, descricao: item.descricao, preco: item.preco, link, tom });
    if ("erro" in r) {
      atualizar(id, { gerando: false, erro: r.erro });
      return r.limite ? "limite" : "erro";
    }
    atualizar(id, { gerando: false, titulo: r.titulo, legenda: r.legenda });
    return "ok";
  }

  async function gerarTodas() {
    setErro("");
    setAviso("");
    const alvo = itensRef.current.filter((i) => i.estado !== "ok" && i.nome.trim() && !i.legenda.trim());
    if (alvo.length === 0) {
      return setAviso("Nada para gerar: preencha o nome do produto dos vídeos (os que já têm legenda são pulados).");
    }
    for (let k = 0; k < alvo.length; k++) {
      setProgressoIA(`Gerando ${k + 1} de ${alvo.length}...`);
      const r = await gerar(alvo[k].id);
      if (r === "limite") {
        setAviso("A IA atingiu o limite do plano grátis. Espere 1 minuto e clique de novo para continuar.");
        break;
      }
      if (k < alvo.length - 1) await esperar(ESPERA_IA_MS);
    }
    setProgressoIA("");
  }

  async function agendarTodos() {
    setErro("");
    setAviso("");
    const pendentes = itens.filter((i) => i.estado !== "ok");
    if (pendentes.length === 0) return setErro("Adicione pelo menos um vídeo.");
    const motivoGeral = validarPublicacao(publicacao, criador);
    if (motivoGeral) return setErro(motivoGeral);

    // confere tudo antes de enviar qualquer coisa
    let problemas = 0;
    for (const i of pendentes) {
      let msg = "";
      if (!i.nome.trim()) msg = "Preencha o nome do produto.";
      else if (!i.legenda.trim()) msg = "Gere ou escreva a legenda.";
      else if (i.duracao && criador.duracaoMaxima && i.duracao > criador.duracaoMaxima)
        msg = `O vídeo tem ${Math.round(i.duracao)} s, mas sua conta aceita até ${criador.duracaoMaxima} s.`;
      else {
        const av = avaliarHorario(i.quando, ocupadosPara(i.id));
        if (!av.ok) msg = `${av.titulo}. ${av.detalhe}`;
      }
      if (msg) problemas++;
      atualizar(i.id, { erro: msg, estado: msg ? "erro" : i.estado });
    }
    if (problemas) return setErro(`Corrija ${problemas} vídeo(s) marcado(s) em vermelho.`);

    setEnviando(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      window.location.href = "/login";
      return;
    }

    let falhas = 0;
    for (const i of pendentes) {
      atualizar(i.id, { estado: "enviando", erro: "", abrirHorario: false });
      const falha = await enviarAgendamento(supabase, user.id, i.arquivo, {
        produto_nome: i.nome,
        produto_descricao: i.descricao,
        preco: i.preco,
        link_produto: link,
        titulo: i.titulo,
        legenda: i.legenda,
        publicar_em: i.quando,
        publicacao: paraBanco(publicacao, criador),
      });
      if (falha) falhas++;
      atualizar(i.id, falha ? { estado: "erro", erro: falha } : { estado: "ok" });
    }
    setEnviando(false);

    if (falhas === 0) {
      window.location.href = "/";
      return;
    }
    setErro(`${pendentes.length - falhas} agendado(s) e ${falhas} com erro. Corrija os marcados e clique de novo.`);
  }

  const pendentes = itens.filter((i) => i.estado !== "ok").length;
  const ocupado = enviando || !!progressoIA;

  return (
    <div className="container">
      <Cabecalho direita={<Link className="btn ghost small" href="/">Voltar</Link>} />
      <div className="pagina-titulo">
        <h1>Vários vídeos de uma vez</h1>
      </div>

      <div className="stack">
        <div className="card stack">
          <strong>1. Escolha os vídeos</strong>
          {/* área de escolher/arrastar vídeos (o input de arquivo fica escondido dentro do label) */}
          <label
            className={`lote-drop ${arrastando ? "arrastando" : ""} ${ocupado || !carregado || itens.length >= MAX_VIDEOS ? "travado" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastando(false);
              if (!ocupado && carregado) adicionarArquivos(e.dataTransfer.files);
            }}
          >
            <input
              type="file"
              multiple
              accept="video/mp4,video/quicktime,video/webm"
              disabled={ocupado || !carregado || itens.length >= MAX_VIDEOS}
              onChange={(e) => {
                adicionarArquivos(e.target.files);
                e.target.value = ""; // permite escolher os mesmos arquivos de novo
              }}
            />
            <span className="lote-drop-ic" aria-hidden>🎬</span>
            <strong>
              {itens.length >= MAX_VIDEOS ? `Limite de ${MAX_VIDEOS} vídeos atingido` : itens.length ? "Adicionar mais vídeos" : "Clique para escolher os vídeos"}
            </strong>
            <span className="muted">ou arraste os arquivos para cá · {itens.length}/{MAX_VIDEOS}</span>
          </label>
          <span className="muted" style={{ fontSize: 13 }}>
            Até {MAX_VIDEOS} vídeos por vez, verticais 9:16, até {MAX_MB} MB cada. Os horários são preenchidos sozinhos
            com os seus horários fixos ({fixos.join(", ")}) — <Link href="/horarios">editar</Link>.
          </span>
        </div>

        <div className="card stack">
          <strong>2. Vale para todos os vídeos</strong>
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

        {itens.length > 0 && (
          <div className="lote-barra">
            <strong>3. Confira cada vídeo ({itens.length})</strong>
            <div className="lote-acoes">
              <button type="button" className="btn small ghost" onClick={redistribuir} disabled={ocupado}>
                ↻ Redistribuir horários
              </button>
              <button type="button" className="btn small" onClick={gerarTodas} disabled={ocupado}>
                {progressoIA || "✨ Gerar todas as legendas"}
              </button>
            </div>
          </div>
        )}

        {itens.map((i, n) => {
          const travado = i.estado === "ok" || i.estado === "enviando" || ocupado;
          const av = avaliarHorario(i.quando, ocupadosPara(i.id));
          return (
            <div key={i.id} className={`card lote-item ${i.estado === "erro" && i.erro ? "com-erro" : ""} ${i.estado === "ok" ? "feito" : ""}`}>
              <div className="lote-topo">
                <video
                  className="lote-video"
                  src={i.preview}
                  muted
                  playsInline
                  controls
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const d = e.currentTarget.duration;
                    if (d && d !== i.duracao) atualizar(i.id, { duracao: d });
                  }}
                />
                <fieldset className="lote-campos" disabled={travado}>
                  <div className="lote-cabeca">
                    <div>
                      <strong>Vídeo {n + 1}</strong>
                      <span className="muted"> · {i.arquivo.name} · {(i.arquivo.size / 1024 / 1024).toFixed(1)} MB</span>
                    </div>
                    {i.estado === "ok" && <span className="badge b-agendado">✓ Agendado</span>}
                    {i.estado === "enviando" && <span className="badge b-enviando">Enviando...</span>}
                    {i.estado !== "ok" && i.estado !== "enviando" && (
                      <button type="button" className="lote-remover" onClick={() => remover(i.id)} aria-label="Remover vídeo">
                        ×
                      </button>
                    )}
                  </div>
                  <div className="row">
                    <div>
                      <label>Nome do produto *</label>
                      <input value={i.nome} onChange={(e) => atualizar(i.id, { nome: e.target.value })} placeholder="Ex.: Tênis branco" />
                    </div>
                    <div style={{ flex: "0 1 140px" }}>
                      <label>Preço</label>
                      <input value={i.preco} onChange={(e) => atualizar(i.id, { preco: e.target.value })} placeholder="R$ 89,90" />
                    </div>
                  </div>
                  <div>
                    <label>Descrição / diferenciais</label>
                    <input value={i.descricao} onChange={(e) => atualizar(i.id, { descricao: e.target.value })} placeholder="Tecido, tamanhos, promoção..." />
                  </div>
                </fieldset>
              </div>

              <fieldset className="lote-legenda" disabled={travado}>
                <div className="lote-cabeca">
                  <label style={{ margin: 0 }}>Legenda + hashtags *</label>
                  <button type="button" className="btn small" onClick={() => gerar(i.id)} disabled={i.gerando}>
                    {i.gerando ? "Gerando..." : i.legenda ? "↻ Gerar outra" : "✨ Gerar"}
                  </button>
                </div>
                <textarea maxLength={2200} value={i.legenda} onChange={(e) => atualizar(i.id, { legenda: e.target.value })} style={{ minHeight: 90 }} />
              </fieldset>

              <div className={`lote-quando ${!av.ok && i.estado !== "ok" ? "erro" : ""}`}>
                <span>
                  📅 <strong>{formatarExtenso(i.quando)}</strong>
                  <span className="muted"> · {i.estado === "ok" ? "agendado" : av.ok ? textoRelativo(i.quando) : av.titulo}</span>
                  {av.ok && av.mesmoHorario && i.estado !== "ok" && <span className="agenda-alerta"> · mesmo horário de outro vídeo</span>}
                </span>
                {!travado && (
                  <button type="button" className="btn small ghost" onClick={() => atualizar(i.id, { abrirHorario: !i.abrirHorario })}>
                    {i.abrirHorario ? "Fechar" : "Alterar"}
                  </button>
                )}
              </div>
              {i.abrirHorario && !travado && (
                <SeletorHorario value={i.quando} onChange={(d) => atualizar(i.id, { quando: d })} ocupados={ocupadosPara(i.id)} horarios={fixos} />
              )}

              {i.erro && <p className="error" style={{ margin: 0, fontSize: 13 }}>{i.erro}</p>}
            </div>
          );
        })}

        {itens.length > 0 && (
          <div className="card stack">
            <strong>4. Publicação no TikTok</strong>
            <PublicacaoTikTok
              criador={criador}
              valor={publicacao}
              onChange={setPublicacao}
              nota="Estas escolhas valem para todos os vídeos desta lista."
            />
          </div>
        )}

        {aviso && <p className="lote-aviso">{aviso}</p>}
        {erro && <p className="error" style={{ margin: 0 }}>{erro}</p>}
        {itens.length > 0 &&
          (() => {
            const motivo = validarPublicacao(publicacao, criador);
            return (
              <>
                <DeclaracaoTikTok conteudoMarca={publicacao.divulgar && publicacao.conteudoMarca} />
                {motivo && !erro && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{motivo}</p>}
                <button className="btn" onClick={agendarTodos} disabled={ocupado || pendentes === 0 || !!motivo} title={motivo ?? undefined}>
                  {enviando ? "Enviando vídeos..." : `Agendar ${pendentes} vídeo${pendentes === 1 ? "" : "s"}`}
                </button>
              </>
            );
          })()}
      </div>
    </div>
  );
}
