import { useEffect, useRef, useState } from "react";
import { api, ErroApi, type MensagemChat } from "../api";
import { Aviso, Etiqueta } from "../componentes/Etiqueta";

interface ItemConversa extends MensagemChat {
  id: number;
  sources?: string[];
  tools_used?: string[];
}

const SUGESTOES = [
  "Minha mãe tem AME, o SUS dá Zolgensma?",
  "Qual o preço máximo judicial do nusinersena em SP?",
  "O SUS fornece risdiplam para o CID G12.0?",
  "Há estoque de nusinersena nas farmácias do SUS no RS?",
];

const LIMITE_MENSAGENS_API = 20;

export function Assistente() {
  const [mensagens, setMensagens] = useState<ItemConversa[]>([]);
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const fimRef = useRef<HTMLDivElement | null>(null);
  const proximoId = useRef(1);

  useEffect(() => {
    document.title = "Assistente de IA · Sinatéia";
  }, []);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensagens, carregando]);

  async function enviar(pergunta: string) {
    const conteudo = pergunta.trim();
    if (!conteudo || carregando) return;

    const novaMensagem: ItemConversa = {
      id: proximoId.current++,
      role: "user",
      content: conteudo,
    };
    const historicoAtualizado = [...mensagens, novaMensagem];
    setMensagens(historicoAtualizado);
    setTexto("");
    setErro(null);
    setCarregando(true);

    const payload: MensagemChat[] = historicoAtualizado
      .slice(-LIMITE_MENSAGENS_API)
      .map(({ role, content }) => ({ role, content }));

    try {
      const resposta = await api.enviarChat(payload);
      setMensagens((atuais) => [
        ...atuais,
        {
          id: proximoId.current++,
          role: "assistant",
          content: resposta.reply,
          sources: resposta.sources,
          tools_used: resposta.tools_used,
        },
      ]);
    } catch (e) {
      setErro(
        e instanceof ErroApi
          ? e.message
          : "Não foi possível obter resposta do assistente. Tente novamente.",
      );
    } finally {
      setCarregando(false);
    }
  }

  function aoSubmeter(evento: React.FormEvent) {
    evento.preventDefault();
    void enviar(texto);
  }

  function aoPressionarTecla(evento: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (evento.key === "Enter" && !evento.shiftKey) {
      evento.preventDefault();
      void enviar(texto);
    }
  }

  function limparConversa() {
    setMensagens([]);
    setErro(null);
    setTexto("");
  }

  return (
    <>
      <header className="cabecalho cabecalho-acoes">
        <div>
          <h1>Assistente de IA</h1>
          <p>
            Tire dúvidas em linguagem natural sobre cobertura no SUS, registro na Anvisa, tetos da
            CMED e estoque nas farmácias.
          </p>
        </div>
        {mensagens.length > 0 && (
          <button
            type="button"
            className="botao pequeno"
            onClick={limparConversa}
            disabled={carregando}
          >
            Nova conversa
          </button>
        )}
      </header>

      <section className="cartao chat-cartao" aria-label="Conversa com o assistente">
        {mensagens.length === 0 ? (
          <div className="chat-vazio">
            <div className="chat-vazio-intro">
              <h2>Como posso ajudar hoje?</h2>
              <p className="secundario">
                O assistente consulta diretamente as bases carregadas no Sinatéia (Anvisa, CMED,
                RENAME, SIGTAP, PCDT, Conitec, SES-RS e BNAFAR) e indica as fontes usadas em cada
                resposta.
              </p>
            </div>
            <div className="chat-sugestoes" role="group" aria-label="Sugestões de perguntas">
              {SUGESTOES.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  className="chat-sugestao"
                  onClick={() => void enviar(sugestao)}
                  disabled={carregando}
                >
                  {sugestao}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-mensagens" aria-live="polite">
            {mensagens.map((item) => (
              <article
                key={item.id}
                className={`chat-bolha chat-bolha-${item.role}`}
                aria-label={item.role === "user" ? "Sua mensagem" : "Resposta do assistente"}
              >
                <span className="chat-autor">
                  {item.role === "user" ? "Você" : "Assistente Sinatéia"}
                </span>
                <div className="chat-texto">{item.content}</div>
                {item.role === "assistant" && item.sources && item.sources.length > 0 && (
                  <footer className="chat-fontes" aria-label="Fontes consultadas">
                    <span className="nota">Fontes consultadas:</span>
                    <div className="etiquetas">
                      {item.sources.map((fonte) => (
                        <Etiqueta key={fonte} tom="info">
                          {fonte}
                        </Etiqueta>
                      ))}
                    </div>
                  </footer>
                )}
              </article>
            ))}

            {carregando && (
              <div className="chat-bolha chat-bolha-assistant chat-carregando" role="status">
                <span className="chat-autor">Assistente Sinatéia</span>
                <p className="chat-digitando">Consultando bases oficiais do Sinatéia…</p>
              </div>
            )}
            <div ref={fimRef} />
          </div>
        )}

        {erro && <Aviso tom="perigo">{erro}</Aviso>}

        <form className="chat-formulario" onSubmit={aoSubmeter}>
          <label htmlFor="chat-pergunta" className="sr">
            Digite sua pergunta para o assistente
          </label>
          <textarea
            id="chat-pergunta"
            className="chat-entrada"
            rows={2}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={aoPressionarTecla}
            placeholder="Pergunte sobre um medicamento, CID, preço CMED ou estoque no SUS…"
            disabled={carregando}
            maxLength={4000}
          />
          <button
            type="submit"
            className="botao primario"
            disabled={carregando || texto.trim().length === 0}
          >
            {carregando ? "Consultando…" : "Enviar"}
          </button>
        </form>

        <p className="nota">
          Respostas baseadas nas bases públicas carregadas no Sinatéia. Caráter informativo — não
          substitui avaliação médica nem orientação jurídica.
        </p>
      </section>
    </>
  );
}
