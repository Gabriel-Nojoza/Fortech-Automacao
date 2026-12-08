"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Opções de publicação exigidas pelo TikTok (Content Sharing Guidelines):
// - mostrar o apelido da conta que vai receber o vídeo;
// - privacidade escolhida à mão, sem valor padrão, com as opções atuais da conta;
// - comentários/dueto/costura desmarcados de início (cinza se a conta desativou);
// - divulgação de conteúdo comercial ("Sua marca" / "Conteúdo de marca");
// - frase de consentimento antes do botão e aviso de processamento.

export type Criador = {
  carregando: boolean;
  conectado: boolean;
  podePostar?: boolean;
  erro?: string;
  nome?: string;
  usuario?: string;
  avatar?: string;
  opcoesPrivacidade?: string[];
  comentarioDesativado?: boolean;
  duetoDesativado?: boolean;
  costuraDesativada?: boolean;
  duracaoMaxima?: number | null;
};

export type ConfigPublicacao = {
  privacidade: string; // "" = ainda não escolhida
  comentario: boolean;
  dueto: boolean;
  costura: boolean;
  divulgar: boolean;
  suaMarca: boolean;
  conteudoMarca: boolean;
};

export const CONFIG_INICIAL: ConfigPublicacao = {
  privacidade: "",
  comentario: false,
  dueto: false,
  costura: false,
  divulgar: false,
  suaMarca: false,
  conteudoMarca: false,
};

const NOMES_PRIVACIDADE: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Todo mundo",
  MUTUAL_FOLLOW_FRIENDS: "Amigos (quem você segue e te segue)",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Só eu",
};

/** Busca os dados ATUAIS da conta TikTok sempre que a tela abre (exigência do TikTok). */
export function useCriadorTikTok(): Criador {
  const [c, setC] = useState<Criador>({ carregando: true, conectado: false });
  useEffect(() => {
    fetch("/api/tiktok/criador", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setC({ carregando: false, podePostar: j.erro ? false : true, ...j }))
      .catch(() => setC({ carregando: false, conectado: false, erro: "Não consegui falar com o servidor." }));
  }, []);
  return c;
}

/** Converte as escolhas para as colunas da tabela agendamentos. */
export function paraBanco(cfg: ConfigPublicacao, criador: Criador) {
  return {
    privacidade: cfg.privacidade,
    permitir_comentario: cfg.comentario,
    permitir_dueto: cfg.dueto,
    permitir_costura: cfg.costura,
    divulgacao_sua_marca: cfg.divulgar && cfg.suaMarca,
    divulgacao_conteudo_marca: cfg.divulgar && cfg.conteudoMarca,
    tiktok_conta: criador.usuario ? `@${criador.usuario}` : criador.nome ?? null,
  };
}

/** Devolve o motivo que impede agendar, ou null se está tudo certo. */
export function validarPublicacao(cfg: ConfigPublicacao, c: Criador, duracaoVideo?: number | null): string | null {
  if (c.carregando) return "Carregando os dados da sua conta TikTok...";
  if (!c.conectado) return "Conecte sua conta TikTok para agendar.";
  if (c.podePostar === false) return c.erro || "O TikTok não está aceitando postagens desta conta agora.";
  if (!cfg.privacidade) return "Escolha quem pode ver o vídeo.";
  if (cfg.divulgar && !cfg.suaMarca && !cfg.conteudoMarca)
    return "Você precisa indicar se o conteúdo promove você, um terceiro ou ambos.";
  if (cfg.divulgar && cfg.conteudoMarca && cfg.privacidade === "SELF_ONLY")
    return "Conteúdo de marca não pode ter a visibilidade 'Só eu'.";
  if (duracaoVideo && c.duracaoMaxima && duracaoVideo > c.duracaoMaxima)
    return `O vídeo tem ${Math.round(duracaoVideo)} s, mas sua conta aceita até ${c.duracaoMaxima} s.`;
  return null;
}

type Props = {
  criador: Criador;
  valor: ConfigPublicacao;
  onChange: (c: ConfigPublicacao) => void;
  /** texto extra, ex.: "Vale para todos os vídeos" */
  nota?: string;
};

export default function PublicacaoTikTok({ criador: c, valor: v, onChange, nota }: Props) {
  const mudar = (m: Partial<ConfigPublicacao>) => onChange({ ...v, ...m });

  if (c.carregando) return <div className="agenda-carregando" style={{ height: 120 }} />;

  if (!c.conectado) {
    return (
      <div className="tt-aviso">
        <strong>Nenhuma conta TikTok conectada</strong>
        <span className="muted">{c.erro || "Conecte a conta TikTok da sua loja para agendar vídeos."}</span>
        <Link className="btn small" href="/conta">Conectar conta TikTok</Link>
      </div>
    );
  }

  const opcoes = c.opcoesPrivacidade ?? [];
  const marcaPrivada = v.divulgar && v.conteudoMarca;
  const rotulo = v.divulgar
    ? v.conteudoMarca
      ? "Seu vídeo será marcado como \"Parceria paga\"."
      : v.suaMarca
        ? "Seu vídeo será marcado como \"Conteúdo promocional\"."
        : null
    : null;

  return (
    <div className="tt">
      <div className="tt-conta">
        {c.avatar ? <img src={c.avatar} alt="" className="tt-avatar" /> : <span className="tt-avatar" />}
        <div>
          <span className="muted">Vai postar na conta</span>
          <strong>
            {c.nome}
            {c.usuario && <span className="muted"> @{c.usuario}</span>}
          </strong>
        </div>
        <Link href="/conta" className="agenda-editar" style={{ marginLeft: "auto" }}>trocar</Link>
      </div>

      {c.podePostar === false && <p className="error" style={{ margin: 0 }}>{c.erro}</p>}
      {nota && <span className="muted" style={{ fontSize: 13 }}>{nota}</span>}

      <div>
        <label htmlFor="tt-priv">Quem pode ver este vídeo *</label>
        <select
          id="tt-priv"
          className="tt-select"
          value={v.privacidade}
          onChange={(e) => mudar({ privacidade: e.target.value })}
        >
          <option value="" disabled>
            Escolha...
          </option>
          {opcoes.map((o) => (
            <option key={o} value={o} disabled={o === "SELF_ONLY" && marcaPrivada}>
              {NOMES_PRIVACIDADE[o] ?? o}
              {o === "SELF_ONLY" && marcaPrivada ? " (indisponível para conteúdo de marca)" : ""}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label>Permitir que as pessoas</label>
        <div className="tt-checks">
          <Marcar texto="Comentem" marcado={v.comentario} desativado={c.comentarioDesativado} onChange={(x) => mudar({ comentario: x })} />
          <Marcar texto="Façam dueto" marcado={v.dueto} desativado={c.duetoDesativado} onChange={(x) => mudar({ dueto: x })} />
          <Marcar texto="Façam costura" marcado={v.costura} desativado={c.costuraDesativada} onChange={(x) => mudar({ costura: x })} />
        </div>
        {(c.comentarioDesativado || c.duetoDesativado || c.costuraDesativada) && (
          <span className="muted" style={{ fontSize: 12 }}>As opções em cinza estão desativadas nas configurações da sua conta TikTok.</span>
        )}
      </div>

      <div className="tt-divulgacao">
        <label className="tt-interruptor">
          <input type="checkbox" checked={v.divulgar} onChange={(e) => mudar({ divulgar: e.target.checked, suaMarca: false, conteudoMarca: false })} />
          <span className="tt-trilho" aria-hidden />
          <span>
            <strong>Divulgação de conteúdo comercial</strong>
            <span className="muted">Ligue se o vídeo promove você, uma marca, produto ou serviço.</span>
          </span>
        </label>

        {!v.divulgar && (
          <span className="tt-dica">
            Vendendo um produto da sua loja? Ligue esta opção e marque <b>Sua marca</b>. Sem isso, o TikTok pode remover o vídeo.
          </span>
        )}

        {v.divulgar && (
          <div className="tt-checks tt-checks-col">
            <Marcar
              texto="Sua marca"
              detalhe="Você está divulgando você mesmo ou o seu próprio negócio."
              marcado={v.suaMarca}
              onChange={(x) => mudar({ suaMarca: x })}
            />
            <Marcar
              texto="Conteúdo de marca"
              detalhe={
                v.privacidade === "SELF_ONLY"
                  ? "Indisponível com 'Só eu': conteúdo de marca não pode ser privado."
                  : "Você está divulgando outra marca ou um terceiro (parceria paga)."
              }
              marcado={v.conteudoMarca}
              desativado={v.privacidade === "SELF_ONLY"}
              onChange={(x) => mudar({ conteudoMarca: x })}
            />
            {rotulo && <span className="tt-rotulo">{rotulo}</span>}
            {!v.suaMarca && !v.conteudoMarca && (
              <span className="error" style={{ fontSize: 13 }}>Você precisa indicar se o conteúdo promove você, um terceiro ou ambos.</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Marcar(p: { texto: string; detalhe?: string; marcado: boolean; desativado?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`tt-check ${p.desativado ? "desativado" : ""}`}>
      <input type="checkbox" checked={p.marcado && !p.desativado} disabled={p.desativado} onChange={(e) => p.onChange(e.target.checked)} />
      <span>
        {p.texto}
        {p.detalhe && <span className="muted tt-detalhe">{p.detalhe}</span>}
      </span>
    </label>
  );
}

/** Frase obrigatória antes do botão de publicar + aviso de processamento. */
export function DeclaracaoTikTok({ conteudoMarca }: { conteudoMarca: boolean }) {
  const musica = (
    <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">
      Confirmação de Uso de Música
    </a>
  );
  return (
    <div className="tt-declaracao">
      <p>
        Ao agendar, você concorda que o vídeo seja publicado na sua conta no horário escolhido e com a{" "}
        {conteudoMarca ? (
          <>
            <a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">
              Política de Conteúdo de Marca
            </a>{" "}
            e a {musica}
          </>
        ) : (
          musica
        )}{" "}
        do TikTok.
      </p>
      <p className="muted">
        Não divulgue produtos proibidos pelo TikTok (réplicas, emagrecedores, cigarro eletrônico, armas, entre outros).
        Em conta comercial, use só músicas da Biblioteca de Música Comercial do TikTok ou áudio próprio.
      </p>
      <p className="muted">Depois de publicado, o vídeo pode levar alguns minutos para aparecer no seu perfil.</p>
    </div>
  );
}
