import Image from "next/image";
import Link from "next/link";
import logoF from "@/assets/logo-f.png";
import logoTexto from "@/assets/logo-fortech.png";

// Cabeçalho de todas as telas do painel: logo da Fortech, botões e o botão da direita (Sair/Voltar).
// No computador fica tudo numa linha; no celular os botões descem para baixo da logo.

type Props = {
  /** botões principais (o primeiro vira o botão grande no celular) */
  children?: React.ReactNode;
  /** botão do canto direito, ex.: Sair ou Voltar */
  direita?: React.ReactNode;
};

export default function Cabecalho({ children, direita }: Props) {
  const loja = process.env.NEXT_PUBLIC_NOME_LOJA;
  return (
    <header className="cab">
      <Link href="/" className="cab-marca" aria-label="Fortech — início">
        <Image src={logoF} alt="" className="cab-f" priority />
        <span className="cab-textos">
          <Image src={logoTexto} alt="Fortech" className="cab-fortech" priority />
          <span className="cab-sub">Automação TikTok{loja ? ` · ${loja}` : ""}</span>
        </span>
      </Link>
      {children && <nav className="cab-acoes">{children}</nav>}
      {direita && <div className="cab-direita">{direita}</div>}
    </header>
  );
}
