import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { nome, descricao, preco, link, tom } = await req.json();
  if (!nome) return NextResponse.json({ error: "Informe o nome do produto" }, { status: 400 });

  // Produto na vitrine do TikTok Shop (afiliado): a chamada leva para a sacolinha do perfil.
  // Links de fora (Shopee etc.) não são clicáveis na legenda do TikTok, então não vão no texto.
  const vitrine = /vitrine|tiktok\s*shop|sacolinha/i.test(String(link || ""));
  const chamada = vitrine
    ? `- Termine chamando para a vitrine do perfil, ex.: "🛒 Tá na minha vitrine: toca no meu perfil e abre a sacolinha". NÃO escreva links nem "link na bio".`
    : `- Termine com uma chamada para ação (ex.: "link na bio", "chama no direct"). Não escreva endereços de site.`;

  const prompt = `Você escreve legendas de TikTok que vendem, em português do Brasil.
Produto: ${nome}
Descrição: ${descricao || "-"}
Preço: ${preco || "-"}
Onde comprar: ${vitrine ? "vitrine do TikTok Shop no perfil" : link || "-"}
Tom desejado: ${tom || "animado e direto"}

Regras:
- Gancho forte na primeira linha (é o que aparece antes do "mais").
- 2 a 4 linhas curtas, com 1 a 3 emojis no total.
${chamada}
- Se houver preço, cite.
- Depois, uma linha com 4 a 6 hashtags relevantes (misture amplas e de nicho; inclua #tiktokmefezcomprar se fizer sentido).
- Nada de promessas falsas ou exageradas.
- "titulo": até 80 caracteres, sem hashtags.

Responda APENAS com JSON: {"titulo": "...", "legenda": "texto da legenda\\n\\n#hashtags"}`;

  const chave = process.env.GEMINI_API_KEY;
  if (!chave) {
    return NextResponse.json(
      { error: "IA não configurada (falta GEMINI_API_KEY). Escreva a legenda à mão." },
      { status: 500 }
    );
  }

  // Gemini (Google AI Studio). Flash-Lite: rápido, barato e com plano grátis.
  const modelo = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": chave, // a chave vai no cabeçalho, nunca na URL (URL aparece em logs)
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.8,
          responseMimeType: "application/json", // pede que a resposta venha só em JSON
        },
      }),
    }
  );

  if (r.status === 429) {
    // limite do plano grátis (por minuto ou por dia) estourou
    return NextResponse.json(
      { error: "Limite da IA atingido. Espere um pouco e tente de novo, ou escreva a legenda à mão." },
      { status: 429 }
    );
  }
  if (!r.ok) {
    const txt = await r.text();
    return NextResponse.json({ error: `Falha na IA: ${txt.slice(0, 200)}` }, { status: 502 });
  }

  const json = await r.json();
  try {
    // o texto da resposta fica em candidates[0].content.parts[].text
    const texto: string = (json.candidates?.[0]?.content?.parts ?? [])
      .map((p: { text?: string }) => p.text ?? "")
      .join("");
    const out = JSON.parse(texto);
    return NextResponse.json({
      titulo: String(out.titulo ?? "").slice(0, 90),
      legenda: String(out.legenda ?? "").slice(0, 2200),
    });
  } catch {
    return NextResponse.json({ error: "A IA respondeu num formato inesperado. Tente de novo." }, { status: 502 });
  }
}
