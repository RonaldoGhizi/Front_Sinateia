import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { ErroApi, type FonteCitada, type MensagemChat, perguntarAoChat, situacaoChat } from "../api";
import { Aviso, Carregando, Etiqueta } from "../componentes/Etiqueta";
import { data } from "../formato";
import { Markdown } from "../markdown";
import { useCarregar } from "../useCarregar";

interface Mensagem extends MensagemChat {
  /** O que o assistente consultou para responder, na ordem. */
  passos?: string[];
  fontes?: FonteCitada[];
  erro?: string;
  emAndamento?: boolean;
}

// A conversa fica só nesta aba do navegador (sessionStorage): o servidor não guarda nada.
const CHAVE = "sinateia.chat";
const MAXIMO_ENVIADAS = 20;

const EXEMPLOS = [
  "O SUS fornece Spinraza para atrofia muscular espinhal?",
  "Qual o preço máximo do Zolgensma numa compra por ordem judicial em São Paulo?",
  "Onde retiro sertralina pelo SUS em Porto Alegre?",
  "Que remédios existem para fibrose cística e quais o SUS fornece?",
];

function lerConversa(): Mensagem[] {
  try {
    const salvas = JSON.parse(sessionStorage.getItem(CHAVE) ?? "[]") as Mensagem[];
    return salvas.filter((m) => !m.emAndamento);
  } catch {
    return [];
  }
}

export function Chat() {
  const situacao = useCarregar((sinal) => situacaoChat(sinal), []);
  const [mensagens, setMensagens] = useState<Mensagem[]>(lerConversa);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const cancelar = useRef<AbortController | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sessionStorage.setItem(CHAVE, JSON.stringify(mensagens));
  }, [mensagens]);
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [mensagens]);
  useEffect(() => () => cancelar.current?.abort(), []);

  function atualizarUltima(mudar: (m: Mensagem) => Mensagem) {
    setMensagens((atuais) => {
      const ultima = atuais[atuais.length - 1];
      // "Nova conversa" pode ter limpado a lista enquanto a resposta chegava.
      if (ultima?.papel !== "assistente") return atuais;
      return [...atuais.slice(0, -1), mudar(ultima)];
    });
  }

  async function perguntar(pergunta: string) {
    pergunta = pergunta.trim();
    if (!pergunta || ocupado) return;
    // Vão para a IA só as trocas completas (sem as respostas que deram erro).
    const historico: MensagemChat[] = mensagens
      .filter((m) => !m.erro && m.texto.trim())
      .map(({ papel, texto }) => ({ papel, texto }));
    const enviar = [...historico, { papel: "usuario" as const, texto: pergunta }].slice(-MAXIMO_ENVIADAS);
    while (enviar[0]?.papel === "assistente") enviar.shift();

    setMensagens((atuais) => [
      ...atuais,
      { papel: "usuario", texto: pergunta },
      { papel: "assistente", texto: "", passos: [], emAndamento: true },
    ]);
    setTexto("");
    setOcupado(true);
    const controle = new AbortController();
    cancelar.current = controle;
    try {
      await perguntarAoChat(
        enviar,
        (evento) => {
          if (evento.tipo === "texto") atualizarUltima((m) => ({ ...m, texto: m.texto + evento.texto }));
          else if (evento.tipo === "ferramenta") atualizarUltima((m) => ({ ...m, passos: [...(m.passos ?? []), evento.rotulo] }));
          else if (evento.tipo === "fim") atualizarUltima((m) => ({ ...m, fontes: evento.fontes, emAndamento: false }));
          else atualizarUltima((m) => ({ ...m, erro: evento.mensagem, emAndamento: false }));
        },
        controle.signal,
      );
    } catch (erro) {
      const mensagem =
        erro instanceof DOMException && erro.name === "AbortError"
          ? "Você interrompeu a resposta."
          : erro instanceof ErroApi
            ? erro.message
            : "A resposta veio num formato inesperado.";
      atualizarUltima((m) => ({ ...m, erro: mensagem }));
    } finally {
      atualizarUltima((m) => ({ ...m, emAndamento: false }));
      setOcupado(false);
      cancelar.current = null;
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    void perguntar(texto);
  }

  function teclas(evento: KeyboardEvent<HTMLTextAreaElement>) {
    if (evento.key === "Enter" && !evento.shiftKey) {
      evento.preventDefault();
      void perguntar(texto);
    }
  }

  function novaConversa() {
    cancelar.current?.abort();
    setMensagens([]);
  }

  const desligado = situacao?.estado === "pronto" && !situacao.dados.disponivel;

  return (
    <>
      <header className="cabecalho cabecalho-acoes">
        <div className="cabecalho">
          <h1>Pergunte ao Sinatéia</h1>
          <p>
            Escreva do seu jeito, com o nome do remédio e da doença como você conhece. A IA consulta as bases públicas do
            Sinatéia (Anvisa, CMED, RENAME, SIGTAP, PCDT, Conitec, BNAFAR e farmácias do RS) e responde citando as fontes.
          </p>
        </div>
        {mensagens.length > 0 && (
          <button type="button" className="botao" onClick={novaConversa}>
            Nova conversa
          </button>
        )}
      </header>

      <Aviso tom="info">
        <span>
          <strong>Não escreva nome, CPF ou outros dados pessoais.</strong> A conversa não fica salva no servidor: fica só
          nesta aba e some quando você a fecha. As respostas não substituem o médico nem o advogado.
        </span>
      </Aviso>

      {situacao?.estado === "carregando" && <Carregando />}
      {situacao?.estado === "erro" && <Aviso>{situacao.mensagem}</Aviso>}
      {desligado && (
        <Aviso tom="alerta">
          O chat está desligado neste servidor: falta a chave da API da Anthropic (ANTHROPIC_API_KEY no .env).
        </Aviso>
      )}

      <section className="chat" aria-label="Conversa">
        {mensagens.length === 0 ? (
          <div className="cartao chat-vazio">
            <h2>Exemplos de perguntas</h2>
            <div className="chat-exemplos">
              {EXEMPLOS.map((exemplo) => (
                <button key={exemplo} type="button" className="botao chat-exemplo" disabled={desligado} onClick={() => void perguntar(exemplo)}>
                  {exemplo}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="chat-mensagens" aria-live="polite">
            {mensagens.map((m, i) =>
              m.papel === "usuario" ? (
                <li key={i} className="chat-usuario">
                  <span className="sr">Você: </span>
                  {m.texto}
                </li>
              ) : (
                <li key={i} className="cartao chat-assistente">
                  {m.passos && m.passos.length > 0 && (
                    <ul className="chat-passos" aria-label="Consultas feitas">
                      {m.passos.map((passo, j) => (
                        <li key={j}>
                          <span aria-hidden="true">{m.emAndamento && j === m.passos!.length - 1 && !m.texto ? "…" : "✓"}</span> {passo}
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.texto ? (
                    <div className="chat-texto">
                      <Markdown texto={m.texto} />
                    </div>
                  ) : (
                    m.emAndamento && <Carregando texto={m.passos?.length ? "Consultando as bases…" : "Pensando…"} />
                  )}
                  {m.erro && <Aviso>{m.erro}</Aviso>}
                  {m.fontes && m.fontes.length > 0 && (
                    <div className="etiquetas" aria-label="Bases consultadas">
                      {m.fontes.map((f) => (
                        <Etiqueta key={f.fonte} tom={f.atualizada_em ? "info" : "neutro"}>
                          {f.titulo}
                          {f.atualizada_em ? ` · ${data(f.atualizada_em)}` : " · não carregada"}
                        </Etiqueta>
                      ))}
                    </div>
                  )}
                </li>
              ),
            )}
          </ol>
        )}
        <div ref={fim} />
      </section>

      <form className="cartao chat-entrada nao-imprimir" onSubmit={enviar}>
        <label htmlFor="pergunta" className="sr">
          Sua pergunta
        </label>
        <textarea
          id="pergunta"
          rows={2}
          maxLength={4000}
          placeholder="Ex.: minha mãe tem esclerose múltipla e o médico receitou ocrelizumabe. O SUS dá?"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={teclas}
          disabled={desligado}
        />
        <div className="acoes">
          {ocupado ? (
            <button type="button" className="botao" onClick={() => cancelar.current?.abort()}>
              Parar
            </button>
          ) : (
            <button type="submit" className="botao primario" disabled={desligado || !texto.trim()}>
              Perguntar
            </button>
          )}
          <span className="dica">Enter envia; Shift+Enter quebra a linha.</span>
        </div>
      </form>
    </>
  );
}
