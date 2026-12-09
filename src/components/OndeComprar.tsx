"use client";

// Campo "Onde comprar" com atalhos. "Vitrine do TikTok Shop" faz a IA chamar para a sacolinha do perfil
// (para afiliado do TikTok Shop, sem precisar do link laranja no vídeo).

export const VITRINE = "Vitrine do TikTok Shop (sacolinha do perfil)";
const ATALHOS = [
  { rotulo: "🛒 Vitrine do TikTok Shop", valor: VITRINE },
  { rotulo: "🔗 Link na bio", valor: "link na bio" },
  { rotulo: "💬 Chama no direct", valor: "chama no direct" },
];

export default function OndeComprar({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label>Onde comprar</label>
      <input value={valor} onChange={(e) => onChange(e.target.value)} placeholder="Escolha abaixo ou escreva" />
      <div className="atalhos">
        {ATALHOS.map((a) => (
          <button
            type="button"
            key={a.valor}
            className={`atalho ${valor === a.valor ? "ativo" : ""}`}
            onClick={() => onChange(a.valor)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}
