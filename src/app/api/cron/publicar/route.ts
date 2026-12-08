import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  PRIVACIDADES,
  TikTokErro,
  consultarCriador,
  consultarStatus,
  enviarArquivo,
  iniciarPostagem,
  mensagemErro,
  mensagemFalha,
  type Privacidade,
} from "@/lib/tiktok";
import { tokenValido } from "@/lib/tiktok-contas";
import {
  ShopErro,
  consultarPrecheck,
  consultarVideo,
  enviarVideo,
  mensagemErroShop,
  pedirPrecheck,
  problemasPrecheck,
  publicarVideo,
} from "@/lib/tiktokshop";
import { tokenShop } from "@/lib/tiktokshop-contas";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Robô de publicação. Deve ser chamado a cada minuto (crontab da VPS ou `npm run agendador`):
//   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://SEU-DOMINIO/api/cron/publicar
// 1) confere no TikTok os vídeos que estão "processando";
// 2) publica os "pendente" cuja hora chegou (FILE_UPLOAD: o servidor baixa do Supabase e envia ao TikTok).

const POR_RODADA = 5; // o TikTok aceita 6 inícios de postagem por minuto por conta
const MAX_TENTATIVAS = 3;

type Agendamento = {
  id: string;
  user_id: string;
  video_path: string;
  legenda: string;
  publicar_em: string;
  status: string;
  privacidade: Privacidade | null;
  permitir_comentario: boolean;
  permitir_dueto: boolean;
  permitir_costura: boolean;
  divulgacao_sua_marca: boolean;
  divulgacao_conteudo_marca: boolean;
  publish_id: string | null;
  tentativas: number;
  atualizado_em: string | null;
  // TikTok Shop (afiliado): preenchido = posta com o link do produto
  shop_produto_id?: string | null;
  shop_ancora?: string | null;
  shop_arquivo_id?: string | null;
  shop_precheck_id?: string | null;
  shop_video_id?: string | null;
};

const POSTANDO = "postando"; // marca em shop_video_id enquanto o pedido de postagem está em andamento

function autorizado(req: Request) {
  const segredo = process.env.CRON_SECRET;
  const enviado = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!segredo || !enviado) return false;
  const a = Buffer.from(segredo);
  const b = Buffer.from(enviado);
  return a.length === b.length && timingSafeEqual(a, b);
}

const tipoDoArquivo = (path: string) =>
  path.endsWith(".mov") ? "video/quicktime" : path.endsWith(".webm") ? "video/webm" : "video/mp4";

export async function POST(req: Request) {
  if (!autorizado(req)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const admin = createAdminClient();
  const agora = new Date();
  const log: string[] = [];

  const marcar = (id: string, campos: Record<string, unknown>) =>
    admin.from("agendamentos").update({ ...campos, atualizado_em: new Date().toISOString() }).eq("id", id);

  /** Erro no caminho do TikTok Shop: temporário volta para a fila (até 3 vezes), o resto vira Erro. */
  const falhaShop = async (a: Agendamento, e: unknown, voltarPara: "pendente" | "processando") => {
    const tentativas = (a.tentativas ?? 0) + 1;
    if (e instanceof ShopErro && e.temporario && tentativas < MAX_TENTATIVAS) {
      await marcar(a.id, { status: voltarPara, tentativas, erro: `Tentativa ${tentativas}: ${mensagemErroShop(e)}` });
    } else {
      await marcar(a.id, { status: "erro", tentativas, erro: mensagemErroShop(e) });
    }
    return `${a.id}: [shop] ${mensagemErroShop(e)}`;
  };
  const produtoDe = (a: Agendamento) => ({ product_id: a.shop_produto_id!, title: a.shop_ancora || "Ver produto" });

  // TikTok Shop, parte 1 (na hora marcada): envia o vídeo e pede a pré-análise.
  const envioShop = async (a: Agendamento) => {
    try {
      const { token } = await tokenShop(admin, a.user_id);
      const baixado = await admin.storage.from("videos").download(a.video_path);
      if (baixado.error || !baixado.data) throw new Error(`Não consegui ler o vídeo no armazenamento: ${baixado.error?.message}`);
      const bytes = new Uint8Array(await baixado.data.arrayBuffer());
      const nome = a.video_path.split("/").pop() || "video.mp4";

      const arquivo = await enviarVideo(token, bytes, tipoDoArquivo(a.video_path), nome);
      await marcar(a.id, { shop_arquivo_id: arquivo });
      const tarefa = await pedirPrecheck(token, arquivo, produtoDe(a));
      await marcar(a.id, { status: "processando", shop_precheck_id: tarefa, erro: null });
      return `${a.id}: [shop] enviado, em pré-análise (${tarefa})`;
    } catch (e) {
      return falhaShop(a, e, "pendente");
    }
  };

  // TikTok Shop, parte 2 (rodadas seguintes): resultado da pré-análise → publica → confere.
  const andamentoShop = async (a: Agendamento) => {
    const parado = a.atualizado_em ? agora.getTime() - new Date(a.atualizado_em).getTime() : 0;
    try {
      const { token } = await tokenShop(admin, a.user_id);

      if (a.shop_video_id === POSTANDO) {
        if (parado > 20 * 60_000) {
          await marcar(a.id, { status: "erro", erro: "A postagem foi interrompida. Confira no TikTok se o vídeo saiu antes de tentar de novo." });
        }
        return `${a.id}: [shop] postagem em andamento`;
      }

      if (a.shop_video_id) {
        const v = await consultarVideo(token, a.shop_video_id);
        if (v.post_status === "SUCCESS") {
          await marcar(a.id, { status: "publicado", erro: null, tiktok_post_id: v.id || a.shop_video_id });
          return `${a.id}: [shop] publicado`;
        }
        if (v.post_status === "FAIL") {
          await marcar(a.id, { status: "erro", erro: "O TikTok Shop não publicou o vídeo. Confira o produto e o vídeo e tente de novo." });
          return `${a.id}: [shop] falhou`;
        }
        if (parado > 3 * 3600_000) {
          await marcar(a.id, { status: "erro", erro: "O TikTok Shop não confirmou a publicação em 3 horas. Confira no app do TikTok." });
        }
        return `${a.id}: [shop] publicando`;
      }

      if (!a.shop_precheck_id || !a.shop_arquivo_id) {
        await marcar(a.id, { status: "erro", erro: "O envio para o TikTok Shop ficou incompleto. Clique em Tentar de novo." });
        return `${a.id}: [shop] sem pré-análise`;
      }

      const pc = await consultarPrecheck(token, a.shop_precheck_id);
      const regras = pc.violation_check_result;
      const qualidade = pc.good_quality_check_result;
      if (regras?.status === "FAIL") {
        await marcar(a.id, { status: "erro", erro: `O TikTok Shop barrou o vídeo: ${problemasPrecheck(regras)}` });
        return `${a.id}: [shop] barrado na pré-análise`;
      }
      if (regras?.status !== "SUCCESS" || qualidade?.status === "PROCESSING") {
        if (parado > 60 * 60_000) {
          await marcar(a.id, { status: "erro", erro: "A pré-análise do TikTok Shop não terminou em 1 hora. Tente de novo." });
        }
        return `${a.id}: [shop] em pré-análise`;
      }
      // qualidade FAIL é só recomendação: publica mesmo assim e registra no log

      // trava antes de postar, para duas rodadas não postarem o mesmo vídeo
      const { data: travou } = await admin
        .from("agendamentos")
        .update({ shop_video_id: POSTANDO, atualizado_em: new Date().toISOString() })
        .eq("id", a.id)
        .is("shop_video_id", null)
        .select("id");
      if (!travou?.length) return `${a.id}: [shop] outra rodada já está postando`;

      try {
        const videoId = await publicarVideo(token, a.shop_arquivo_id, produtoDe(a), a.legenda);
        await marcar(a.id, { shop_video_id: videoId, erro: null });
      } catch (e) {
        await marcar(a.id, { shop_video_id: null });
        throw e;
      }
      const aviso = qualidade?.status === "FAIL" ? ` (dica de qualidade: ${problemasPrecheck(qualidade)})` : "";
      return `${a.id}: [shop] postado, aguardando confirmação${aviso}`;
    } catch (e) {
      return falhaShop(a, e, "processando");
    }
  };

  // ---------- 0) envios que travaram no meio (ex.: servidor reiniciou) ----------
  // Não reenviamos sozinhos para não correr o risco de postar duas vezes.
  const limiteTravado = new Date(agora.getTime() - 20 * 60_000).toISOString();
  await admin
    .from("agendamentos")
    .update({ status: "erro", erro: "O envio foi interrompido. Confira no TikTok se o vídeo saiu antes de tentar de novo.", atualizado_em: agora.toISOString() })
    .eq("status", "enviando")
    .lt("atualizado_em", limiteTravado);

  // ---------- 1) status dos que estão processando no TikTok ----------
  const { data: processando } = await admin.from("agendamentos").select("*").eq("status", "processando").limit(20);
  for (const a of (processando ?? []) as Agendamento[]) {
    if (a.shop_produto_id) {
      log.push(await andamentoShop(a));
      continue;
    }
    try {
      const { token } = await tokenValido(admin, a.user_id);
      const st = await consultarStatus(token, a.publish_id!);
      if (st.status === "PUBLISH_COMPLETE") {
        const postId = st.publicaly_available_post_id?.[0];
        await marcar(a.id, { status: "publicado", erro: null, tiktok_post_id: postId ? String(postId) : null });
        log.push(`${a.id}: publicado`);
      } else if (st.status === "FAILED") {
        await marcar(a.id, { status: "erro", erro: mensagemFalha(st.fail_reason) });
        log.push(`${a.id}: falhou (${st.fail_reason})`);
      } else if (a.atualizado_em && agora.getTime() - new Date(a.atualizado_em).getTime() > 3 * 3600_000) {
        await marcar(a.id, { status: "erro", erro: "O TikTok não confirmou a publicação em 3 horas. Confira no app do TikTok." });
      }
    } catch (e) {
      log.push(`${a.id}: erro ao consultar status (${mensagemErro(e)})`);
    }
  }

  // ---------- 2) publicar os pendentes cuja hora chegou ----------
  const { data: pendentes } = await admin
    .from("agendamentos")
    .select("*")
    .eq("status", "pendente")
    .lte("publicar_em", agora.toISOString())
    .order("publicar_em", { ascending: true })
    .limit(POR_RODADA);

  for (const a of (pendentes ?? []) as Agendamento[]) {
    // trava o item (se outra rodada já pegou, pula)
    const { data: travou } = await admin
      .from("agendamentos")
      .update({ status: "enviando", atualizado_em: new Date().toISOString() })
      .eq("id", a.id)
      .eq("status", "pendente")
      .select("id");
    if (!travou?.length) continue;

    if (a.shop_produto_id) {
      log.push(await envioShop(a));
      continue;
    }

    try {
      if (!a.privacidade || !PRIVACIDADES.includes(a.privacidade)) {
        await marcar(a.id, { status: "erro", erro: "Este agendamento não tem a privacidade escolhida. Use Duplicar e escolha as opções de publicação." });
        continue;
      }
      const { token } = await tokenValido(admin, a.user_id);

      // dados atuais da conta: a privacidade escolhida ainda é permitida?
      const criador = await consultarCriador(token);
      if (!criador.privacy_level_options?.includes(a.privacidade)) {
        await marcar(a.id, { status: "erro", erro: "A privacidade escolhida não está mais disponível nesta conta (ela mudou de pública/privada). Duplique e escolha de novo." });
        continue;
      }

      const baixado = await admin.storage.from("videos").download(a.video_path);
      if (baixado.error || !baixado.data) throw new Error(`Não consegui ler o vídeo no armazenamento: ${baixado.error?.message}`);
      const bytes = new Uint8Array(await baixado.data.arrayBuffer());

      const { publish_id, upload_url } = await iniciarPostagem(
        token,
        {
          title: a.legenda,
          privacy_level: a.privacidade,
          // só desliga se a loja não marcou E (se a conta já desativou, o TikTok desliga de qualquer jeito)
          disable_comment: !a.permitir_comentario || criador.comment_disabled,
          disable_duet: !a.permitir_dueto || criador.duet_disabled,
          disable_stitch: !a.permitir_costura || criador.stitch_disabled,
          brand_organic_toggle: a.divulgacao_sua_marca,
          brand_content_toggle: a.divulgacao_conteudo_marca,
        },
        bytes.length
      );
      // guarda o publish_id antes de enviar, para nunca perder o rastro
      await marcar(a.id, { publish_id });
      await enviarArquivo(upload_url, bytes, tipoDoArquivo(a.video_path));
      await marcar(a.id, { status: "processando", erro: null });
      log.push(`${a.id}: enviado (${publish_id})`);
    } catch (e) {
      const temporario = e instanceof TikTokErro && e.temporario;
      const tentativas = (a.tentativas ?? 0) + 1;
      if (temporario && tentativas < MAX_TENTATIVAS) {
        await marcar(a.id, { status: "pendente", tentativas, erro: `Tentativa ${tentativas}: ${mensagemErro(e)}` });
      } else {
        await marcar(a.id, { status: "erro", tentativas, erro: mensagemErro(e) });
      }
      log.push(`${a.id}: ${mensagemErro(e)}`);
    }
  }

  return NextResponse.json({ ok: true, processando: processando?.length ?? 0, pendentes: pendentes?.length ?? 0, log });
}

// permite testar no navegador/curl com GET também (mesma proteção por segredo)
export const GET = POST;

