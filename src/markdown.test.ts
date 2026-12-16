import { describe, expect, it } from "vitest";
import { blocos } from "./markdown";

describe("blocos do markdown do chat", () => {
  it("separa parágrafos, títulos e listas", () => {
    const texto = "**Sim**, o SUS fornece.\nPelo CEAF.\n\n## Detalhes\n- RENAME\n- PCDT\n\n1. Vá à farmácia\n2. Leve a receita\n\nFontes: Anvisa";
    expect(blocos(texto)).toEqual([
      { tipo: "paragrafo", texto: "**Sim**, o SUS fornece.\nPelo CEAF." },
      { tipo: "titulo", texto: "Detalhes" },
      { tipo: "lista", ordenada: false, itens: ["RENAME", "PCDT"] },
      { tipo: "lista", ordenada: true, itens: ["Vá à farmácia", "Leve a receita"] },
      { tipo: "paragrafo", texto: "Fontes: Anvisa" },
    ]);
  });

  it("texto vazio não gera bloco", () => {
    expect(blocos("")).toEqual([]);
  });
});
