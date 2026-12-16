// Markdown simples das respostas do chat: parágrafos, títulos, listas, **negrito**, *itálico*,
// `código` e links https. Monta elementos React (nada de innerHTML), então o texto do modelo
// não vira HTML.
import { Fragment, type ReactNode } from "react";

export type Bloco =
  | { tipo: "paragrafo"; texto: string }
  | { tipo: "titulo"; texto: string }
  | { tipo: "lista"; ordenada: boolean; itens: string[] };

const ITEM = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/;
const TITULO = /^\s*#{1,6}\s+(.*)$/;

export function blocos(texto: string): Bloco[] {
  const saida: Bloco[] = [];
  let paragrafo: string[] = [];
  const fecharParagrafo = () => {
    if (paragrafo.length) saida.push({ tipo: "paragrafo", texto: paragrafo.join("\n") });
    paragrafo = [];
  };
  for (const linha of texto.split("\n")) {
    const titulo = TITULO.exec(linha);
    const item = ITEM.exec(linha);
    if (!linha.trim()) {
      fecharParagrafo();
    } else if (titulo) {
      fecharParagrafo();
      saida.push({ tipo: "titulo", texto: titulo[1] });
    } else if (item) {
      fecharParagrafo();
      const ordenada = item[1] !== undefined;
      const ultimo = saida[saida.length - 1];
      if (ultimo?.tipo === "lista" && ultimo.ordenada === ordenada) ultimo.itens.push(item[2]);
      else saida.push({ tipo: "lista", ordenada, itens: [item[2]] });
    } else {
      paragrafo.push(linha.trim());
    }
  }
  fecharParagrafo();
  return saida;
}

const EM_LINHA = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g;

export function emLinha(texto: string): ReactNode[] {
  return texto.split(EM_LINHA).map((parte, i) => {
    if (parte.startsWith("**") && parte.endsWith("**") && parte.length > 4) return <strong key={i}>{parte.slice(2, -2)}</strong>;
    if (/^\*[^*\s][^*]*\*$/.test(parte)) return <em key={i}>{parte.slice(1, -1)}</em>;
    if (parte.startsWith("`") && parte.endsWith("`") && parte.length > 2) return <code key={i}>{parte.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(parte);
    if (link)
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer">
          {link[1]}
        </a>
      );
    return <Fragment key={i}>{parte}</Fragment>;
  });
}

export function Markdown({ texto }: { texto: string }) {
  return (
    <>
      {blocos(texto).map((bloco, i) => {
        if (bloco.tipo === "titulo") return <h3 key={i}>{emLinha(bloco.texto)}</h3>;
        if (bloco.tipo === "paragrafo")
          return (
            <p key={i}>
              {bloco.texto.split("\n").map((linha, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  {emLinha(linha)}
                </Fragment>
              ))}
            </p>
          );
        const Lista = bloco.ordenada ? "ol" : "ul";
        return (
          <Lista key={i}>
            {bloco.itens.map((item, j) => (
              <li key={j}>{emLinha(item)}</li>
            ))}
          </Lista>
        );
      })}
    </>
  );
}
