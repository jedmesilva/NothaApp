import { useEffect, useState } from "react";
import { ArrowRight, Bell, Calendar, Check, CheckCheck, ChevronDown, Users, Zap, ChevronRight, Clock, CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert, Landmark, Mail, Phone, Wallet } from "lucide-react";

export const tokens = {
  cor: {
    verde: "#15301f", preto: "#000000", branco: "#ffffff", texto2: "#526a5e",
    borda: "#d3d6d5", foco: "#3d7a57", azul: "#D6EEF9", amarelo: "#FAEBB0",
    erro: "#B23B2E", erroFundo: "#FBE9E7", sucesso: "#2F6B48", sucessoFundo: "#E3F4EA",
    alerta: "#805A00", alertaFundo: "#FDF3D0", neutroFundo: "#EEF0EF", alertaClaro: "#F5C451", erroClaro: "#F5968A",
  },
  fonte: '"Plus Jakarta Sans", system-ui, sans-serif',
  texto: {
    frase: { fontSize: 40, fontWeight: 700, letterSpacing: -1.2, lineHeight: 1.18 },
    valor: { fontSize: 48, fontWeight: 600, letterSpacing: "-0.025em", lineHeight: 1.1 },
    secao: { fontSize: 20, fontWeight: 600, letterSpacing: "-0.025em" },
    botao: { fontSize: 16.5, fontWeight: 600 },
    corpo: { fontSize: 16, fontWeight: 400 },
    apoio: { fontSize: 13.5, fontWeight: 400 },
  },
  raio: { card: 24, destaque: 32, pill: 999 },
  altura: { botao: 54, toque: 44 },
  toque: { escala: 0.97, escalaPequena: 0.9, tempo: "120ms" },
};

const { cor: c, texto: tx, raio, altura, toque } = tokens;
const linha = { display: "flex", alignItems: "center", gap: 12 };
const borda = `1px solid ${c.borda}`;
const botao = { ...linha, ...tx.botao, justifyContent: "center", gap: 9, width: "100%", height: altura.botao, borderRadius: raio.pill, fontFamily: "inherit", cursor: "pointer" };
const redondo = (t, fundo) => ({ width: t, height: t, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: fundo });

const Secao = ({ titulo, children }) => (
  <section style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 36 }}>
    <h2 style={{ ...tx.secao, margin: 0 }}>{titulo}</h2>
    {children}
  </section>
);

const Dado = ({ Icone, fundo, valor, legenda }) => (
  <div className="toque" style={{ ...linha, padding: "18px 20px", border: borda, borderRadius: raio.card }}>
    <span style={redondo(46, fundo)}><Icone size={22} /></span>
    <span style={{ flex: 1 }}>
      <b style={{ display: "block", fontSize: 22, fontWeight: 600 }}>{valor}</b>
      <small style={{ ...tx.apoio, color: c.texto2 }}>{legenda}</small>
    </span>
    <ChevronRight size={20} />
  </div>
);

const Campo = ({ rotulo, valor, cor = c.borda, Icone, msg, desativado }) => (
  <label style={{ display: "block", opacity: desativado ? 0.45 : 1 }}>
    <span style={{ ...tx.apoio, display: "block", marginBottom: 6 }}>{rotulo}</span>
    <span style={{ ...linha, height: altura.botao, padding: "0 18px 0 20px", borderRadius: raio.pill, border: `${msg ? 1.5 : 1}px solid ${cor}` }}>
      <input defaultValue={valor} disabled={desativado} aria-invalid={cor === c.erro} style={{ flex: 1, minWidth: 0, border: 0, background: "transparent", color: c.verde, font: "inherit", ...tx.corpo }} />
      {Icone && <Icone size={19} color={cor} />}
    </span>
    {msg && <span style={{ ...tx.apoio, display: "block", margin: "6px 20px 0", color: cor }}>{msg}</span>}
  </label>
);

const Aviso = ({ Icone, cor, fundo, titulo, texto, acao }) => (
  <div role={cor === c.erro ? "alert" : "status"} style={{ display: "flex", gap: 12, padding: 16, borderRadius: raio.card, background: fundo }}>
    <Icone size={22} color={cor} style={{ flexShrink: 0 }} />
    <div style={tx.apoio}>
      <b style={{ display: "block", color: cor }}>{titulo}</b>
      {texto}
      {acao && <button type="button" style={{ display: "block", minHeight: altura.toque, border: 0, padding: 0, background: "none", color: cor, font: "inherit", fontWeight: 700, textDecoration: "underline" }}>{acao}</button>}
    </div>
  </div>
);

const TOASTS = {
  Sucesso: { Icone: CircleCheck, cor: c.sucesso, fundo: c.sucessoFundo, msg: "Pedido enviado." },
  Erro: { Icone: CircleAlert, cor: c.erro, fundo: c.erroFundo, msg: "Não foi possível concluir." },
  Alerta: { Icone: TriangleAlert, cor: c.alerta, fundo: c.alertaFundo, msg: "Sua parcela vence amanhã." },
};

export function Toast({ tipo, onFechar, duracao = 3500 }) {
  useEffect(() => {
    const id = setTimeout(onFechar, duracao);
    return () => clearTimeout(id);
  }, []);
  const { Icone, cor, fundo, msg } = TOASTS[tipo];
  return (
    <button type="button" role={tipo === "Erro" ? "alert" : "status"} onClick={onFechar}
      style={{ ...linha, position: "fixed", top: "calc(12px + env(safe-area-inset-top))", left: 20, right: 20, width: "fit-content", maxWidth: 350, margin: "0 auto", minHeight: altura.toque, padding: "10px 18px 10px 16px", gap: 8, border: 0, borderRadius: raio.pill, background: fundo, color: cor, font: "inherit", fontSize: 14, fontWeight: 600, textAlign: "left", animation: "entra 200ms ease-out", zIndex: 10 }}>
      <Icone size={20} style={{ flexShrink: 0 }} /> {msg}
    </button>
  );
}

const reais = (centavos) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const primario = { ...botao, border: 0, background: c.verde, color: c.branco };

export function BotaoCarregando({ carregando, children, ...props }) {
  return (
    <button type="button" {...props} disabled={carregando || props.disabled} aria-busy={carregando}
      style={{ ...primario, opacity: props.disabled ? 0.45 : 1 }}>
      {carregando ? <LoaderCircle size={22} aria-label="Carregando" style={{ animation: "gira 800ms linear infinite" }} /> : children}
    </button>
  );
}

export function CampoValor({ centavos, onChange, maximo }) {
  const passou = centavos > maximo;
  return (
    <div>
      <label style={{ display: "block", padding: "16px 20px", borderRadius: raio.card, border: `${passou ? 1.5 : 1}px solid ${passou ? c.erro : c.borda}` }}>
        <span style={{ ...tx.apoio, color: c.texto2 }}>Valor</span>
        <input inputMode="numeric" aria-invalid={passou} value={reais(centavos)}
          onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 9)))}
          style={{ ...tx.frase, width: "100%", border: 0, padding: 0, background: "transparent", fontFamily: "inherit", color: passou ? c.erro : c.verde }} />
      </label>
      <p style={{ ...tx.apoio, margin: "6px 20px 10px", color: passou ? c.erro : c.texto2 }}>
        {passou ? "Acima do limite de " : "Limite de "}{reais(maximo)}
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        {[10000, 50000, 100000].map((v) => (
          <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={centavos === v}
            style={{ flex: 1, height: altura.toque, borderRadius: raio.pill, border: borda, font: "inherit", fontSize: 14, fontWeight: 600, background: centavos === v ? c.verde : c.branco, color: centavos === v ? c.branco : c.verde }}>
            {reais(v).replace(",00", "")}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BottomSheet({ titulo, onFechar, children }) {
  useEffect(() => {
    const tecla = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onFechar]);
  return (
    <div onClick={onFechar} style={{ position: "fixed", inset: 0, zIndex: 9, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "#00000078" }}>
      <div role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 390, padding: "10px 20px calc(24px + env(safe-area-inset-bottom))", borderRadius: `${raio.destaque}px ${raio.destaque}px 0 0`, background: c.branco, animation: "sobe 240ms ease-out" }}>
        <div style={{ width: 40, height: 4, margin: "0 auto 18px", borderRadius: 4, background: c.borda }} />
        <h3 style={{ ...tx.secao, margin: "0 0 16px" }}>{titulo}</h3>
        {children}
      </div>
    </div>
  );
}

function Pedido({ onOk }) {
  const [centavos, setCentavos] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const maximo = 100000;

  useEffect(() => {
    if (!enviando) return;
    const id = setTimeout(() => { setEnviando(false); setAberto(false); onOk(); }, 1500);
    return () => clearTimeout(id);
  }, [enviando]);

  return (
    <>
      <CampoValor centavos={centavos} onChange={setCentavos} maximo={maximo} />
      <BotaoCarregando disabled={!centavos || centavos > maximo} onClick={() => setAberto(true)}>Pedir empréstimo</BotaoCarregando>
      {aberto && (
        <BottomSheet titulo="Confirmar pedido" onFechar={() => !enviando && setAberto(false)}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "14px 0", marginBottom: 16, borderBottom: borda }}>
            <span style={{ color: c.texto2 }}>Valor</span><b>{reais(centavos)}</b>
          </div>
          <BotaoCarregando carregando={enviando} onClick={() => setEnviando(true)}>Confirmar</BotaoCarregando>
        </BottomSheet>
      )}
    </>
  );
}

const Esqueleto = () => (
  <div aria-label="Carregando dados" style={{ ...linha, padding: "18px 20px", border: borda, borderRadius: raio.card, animation: "pulsa 1.2s ease-in-out infinite" }}>
    <span style={redondo(46, c.borda)} />
    <span style={{ flex: 1 }}>
      <span style={{ display: "block", width: "45%", height: 18, marginBottom: 8, borderRadius: 8, background: c.borda }} />
      <span style={{ display: "block", width: "70%", height: 12, borderRadius: 8, background: c.borda }} />
    </span>
  </div>
);

const STATUS = {
  analise: { rotulo: "Em análise", Icone: Clock, cor: c.alerta, fundo: c.alertaFundo },
  vencendo: { rotulo: "Vence em breve", Icone: TriangleAlert, cor: c.alerta, fundo: c.alertaFundo },
  emDia: { rotulo: "Em dia", Icone: CircleCheck, cor: c.sucesso, fundo: c.sucessoFundo },
  atrasado: { rotulo: "Atrasado", Icone: CircleAlert, cor: c.erro, fundo: c.erroFundo },
  quitado: { rotulo: "Quitado", Icone: CheckCheck, cor: c.texto2, fundo: c.neutroFundo },
};

export function Selo({ status }) {
  const { rotulo, Icone, cor, fundo } = STATUS[status];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 28, padding: "0 12px 0 9px", borderRadius: raio.pill, background: fundo, color: cor, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" }}>
      <Icone size={14} /> {rotulo}
    </span>
  );
}

export function CardLimite({ limite, usado, onPedir }) {
  const disponivel = Math.max(limite - usado, 0);
  const pct = limite ? Math.min(Math.floor((usado / limite) * 100), 100) : 0;
  const estado = limite <= 0 ? "semLimite" : disponivel <= 0 ? "esgotado" : pct >= 80 ? "quase" : "normal";
  const cor = { esgotado: c.erroClaro, quase: c.alertaClaro }[estado] || c.branco;
  const valor = (v) => reais(v * 100).replace(",00", "");
  const caixa = { padding: 24, borderRadius: raio.destaque, background: c.verde, color: "#b5c4bb", fontSize: 14 };

  if (estado === "semLimite") {
    return (
      <div style={caixa}>
        Limite
        <div style={{ ...tx.secao, fontSize: 28, color: c.branco, margin: "8px 0 6px" }}>Sem limite disponível</div>
        Ainda não há um limite liberado para você.
      </div>
    );
  }

  return (
    <div style={caixa}>
      Limite disponível
      <div style={{ ...tx.valor, color: c.branco, margin: "6px 0 2px" }}>{valor(disponivel)}</div>
      de {valor(limite)}
      <div style={{ height: 6, margin: "20px 0 10px", borderRadius: raio.pill, background: "#ffffff26" }}>
        <div style={{ width: `${pct}%`, height: "100%", borderRadius: raio.pill, background: cor }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <span>{valor(usado)} utilizados</span><span>{pct}%</span>
      </div>
      {estado !== "normal" && (
        <div style={{ ...linha, gap: 8, marginTop: 16, color: cor, fontWeight: 600 }}>
          {estado === "quase" ? <TriangleAlert size={18} /> : <CircleAlert size={18} />}
          {estado === "quase" ? "Limite quase atingido" : "Você usou todo o seu limite"}
        </div>
      )}
      <button type="button" onClick={onPedir} disabled={estado === "esgotado"}
        style={{ ...botao, marginTop: 20, border: 0, background: estado === "esgotado" ? "#ffffff1f" : c.branco, color: estado === "esgotado" ? "#ffffff80" : c.verde }}>
        {estado === "esgotado" ? "Limite esgotado" : "Pedir empréstimo"}
      </button>
    </div>
  );
}

const inteiro = (v) => reais(v * 100).replace(",00", "");
const caixaEmp = { padding: 22, borderRadius: raio.card, border: borda };
const entre = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 };
const apoio = { ...tx.apoio, color: c.texto2 };
const rotulo = { display: "block", fontSize: 11.5, fontWeight: 700, letterSpacing: 0.4, textTransform: "uppercase", color: c.texto2 };

const Barra = ({ pct }) => (
  <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
    style={{ height: 10, margin: "10px 0", borderRadius: raio.pill, background: c.neutroFundo, overflow: "hidden" }}>
    <div style={{ width: `${pct}%`, height: "100%", background: c.verde }} />
  </div>
);

// vencimento: "AAAA-MM-DD". total e parcela em reais.
export function ResumoEmprestimos({ total, parcela, vencimento, ativos = 1, emAnalise = 0, hoje = new Date(), onAbrir, onPagar, onVerAnalise }) {
  const [ano, mes, dia] = vencimento.split("-").map(Number);
  const data = new Date(ano, mes - 1, dia);
  const dias = Math.round((data - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000);
  const status = dias < 0 ? "atrasado" : dias <= 5 ? "vencendo" : "emDia";
  const { cor, fundo } = STATUS[status];
  const prazo = dias < 0 ? `Atrasada há ${-dias} ${dias === -1 ? "dia" : "dias"}`
    : dias === 0 ? "Vence hoje" : dias === 1 ? "Vence amanhã" : `Vence em ${dias} dias`;
  const limpo = { width: "100%", border: 0, background: "none", color: c.verde, font: "inherit", textAlign: "left", outlineOffset: -4 };

  return (
    <article style={{ border: borda, borderRadius: raio.card }}>
      <button type="button" onClick={onAbrir} style={{ ...limpo, display: "block", padding: "20px 20px 16px" }}>
        <span style={entre}>
          <span style={{ ...linha, gap: 10 }}>
            <span style={redondo(altura.toque, c.amarelo)}><Landmark size={20} /></span>
            <span style={apoio}>Falta pagar</span>
          </span>
          <Selo status={status} />
        </span>
        <span style={{ ...entre, marginTop: 12 }}>
          <b style={tx.frase}>{inteiro(total)}</b>
          <ChevronRight size={20} />
        </span>
        <span style={apoio}>{ativos} {ativos === 1 ? "empréstimo ativo" : "empréstimos ativos"}</span>
      </button>

      <div style={{ margin: "0 8px 8px", padding: 14, borderRadius: 18, background: fundo }}>
        <div style={{ ...linha, gap: 14 }}>
          <span aria-hidden="true" style={{ width: 56, flexShrink: 0, padding: "8px 0", borderRadius: 16, background: c.branco, textAlign: "center" }}>
            <span style={{ ...rotulo, color: cor }}>{data.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
            <b style={{ display: "block", fontSize: 22, fontWeight: 700 }}>{dia}</b>
          </span>
          <span style={{ flex: 1 }}>
            <span style={{ ...apoio, display: "block" }}>{dias < 0 ? "Parcela atrasada" : "Próxima parcela"}</span>
            <b style={{ display: "block", fontSize: 22, fontWeight: 600 }}>{inteiro(parcela)}</b>
            <time dateTime={vencimento} style={{ ...tx.apoio, fontWeight: 700, color: cor }}>{prazo}</time>
          </span>
        </div>
        <button type="button" onClick={onPagar}
          style={{ ...(status === "emDia" ? { ...botao, border: borda, background: c.branco, color: c.verde } : primario), marginTop: 14 }}>
          {status === "emDia" ? "Antecipar parcela" : "Pagar agora"}
        </button>
      </div>

      {emAnalise > 0 && (
        <button type="button" onClick={onVerAnalise}
          style={{ ...limpo, ...linha, gap: 10, minHeight: 56, padding: "0 20px", borderTop: borda, fontSize: 14, fontWeight: 600 }}>
          <Clock size={18} color={c.texto2} />
          <span style={{ flex: 1 }}>{emAnalise} {emAnalise === 1 ? "pedido em análise" : "pedidos em análise"}</span>
          <ChevronRight size={18} color={c.texto2} />
        </button>
      )}
    </article>
  );
}

const Grupo = ({ titulo, quantidade }) => (
  <h3 style={{ ...linha, gap: 8, margin: "14px 0 0", fontSize: 15, fontWeight: 700 }}>
    {titulo}
    <span style={{ ...redondo(24, c.neutroFundo), fontSize: 12 }}>{quantidade}</span>
  </h3>
);

export function CardEmprestimo({ valor, porPeriodo, periodo, selo, captado, pago, parcelas, ciclo, vence, taxa, total }) {
  const [aberto, setAberto] = useState(false);
  const ativo = pago !== undefined;
  const pct = Math.round((ativo ? pago / total : captado / valor) * 100);
  const IconeSelo = ativo ? Zap : Users;
  const itens = [["Parcelas", parcelas, vence], ["Ciclo", ciclo], ["Taxa total", taxa], ["Total a pagar", inteiro(total)]];

  return (
    <article style={{ ...caixaEmp, border: ativo ? borda : `1.5px dashed #a8b0ac` }}>
      <div style={{ ...entre, alignItems: "flex-start" }}>
        <span style={apoio}>Valor do empréstimo</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 32, padding: "0 12px", borderRadius: raio.pill, background: ativo ? c.verde : c.neutroFundo, color: ativo ? c.branco : c.texto2, fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap" }}>
          <IconeSelo size={14} /> {selo}
        </span>
      </div>
      <b style={{ display: "block", fontSize: 28, fontWeight: 700, letterSpacing: -0.6, marginTop: 6 }}>{inteiro(valor)}</b>
      <div style={apoio}>{inteiro(porPeriodo)}/{periodo}</div>

      <div style={{ marginTop: 18, paddingTop: 18, borderTop: borda }}>
        <span style={rotulo}>{ativo ? "Pagamento" : "Captação"}</span>
        <div style={{ ...entre, marginTop: 8 }}>
          <b style={{ fontSize: 16 }}>{ativo ? `${parcelas.split(" ")[0]} parcelas mensais` : `${pct}% captado`}</b>
          <b style={{ ...apoio, fontWeight: 700 }}>{ativo ? `${pct}% pago` : `${inteiro(captado)} de ${inteiro(valor)}`}</b>
        </div>
        <Barra pct={pct} />
        {ativo && <div style={{ ...entre, ...apoio }}><span>{inteiro(pago)} pago</span><span>{inteiro(total)} total</span></div>}
      </div>

      <button type="button" aria-expanded={aberto} onClick={() => setAberto(!aberto)}
        style={{ ...linha, justifyContent: "center", gap: 6, width: "100%", minHeight: altura.toque, marginTop: 8, border: 0, background: "none", color: c.verde, font: "inherit", fontSize: 14, fontWeight: 700 }}>
        {aberto ? "Ocultar detalhes" : "Ver detalhes"}
        <ChevronDown size={18} style={{ transform: aberto ? "rotate(180deg)" : "none" }} />
      </button>

      {aberto && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px 12px", marginTop: 18, paddingTop: 18, borderTop: borda }}>
        {itens.map(([nome, v, extra]) => (
          <div key={nome}>
            <span style={rotulo}>{nome}</span>
            <b style={{ fontSize: 16 }}>{v}</b>
            {extra && <div style={{ ...apoio, fontSize: 12.5 }}>{extra}</div>}
          </div>
        ))}
      </div>}
    </article>
  );
}

export default function DesignSystem() {
  const [aviso, setAviso] = useState(null);
  const [aba, setAba] = useState("Crédito");

  return (
    <main onTouchStart={() => {}} style={{ minHeight: "100dvh", background: c.branco, color: c.verde, fontFamily: tokens.fonte }}>
      <style>{`@import url("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap");
        button:focus-visible, input:focus-visible { outline: 2px solid ${c.foco}; outline-offset: 2px; }
        * { box-sizing: border-box; }
        button, .toque, .toque-p { -webkit-tap-highlight-color: transparent; cursor: pointer; user-select: none; transition: transform ${toque.tempo} ease-out; }
        button:active:not(:disabled), .toque:active { transform: scale(${toque.escala}); }
        .toque-p:active { transform: scale(${toque.escalaPequena}); }
        @keyframes entra { from { opacity: 0; transform: translateY(-12px); } }
        @keyframes sobe { from { transform: translateY(100%); } }
        @keyframes gira { to { transform: rotate(360deg); } }
        @keyframes pulsa { 50% { opacity: 0.45; } }
        @media (prefers-reduced-motion: reduce) { button, .toque, .toque-p { transition: none; } }`}</style>
      <div style={{ maxWidth: 390, margin: "0 auto", padding: "32px 20px 48px" }}>
        <h1 style={{ ...tx.frase, margin: 0 }}>Notha<br />design system</h1>

        <Secao titulo="Cores">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
            {Object.entries(c).map(([nome, hex]) => (
              <div key={nome} style={{ fontSize: 11 }}>
                <div style={{ height: 56, borderRadius: 16, background: hex, border: borda, marginBottom: 6 }} />
                <b>{nome}</b>
                <div style={{ color: c.texto2 }}>{hex.toUpperCase()}</div>
              </div>
            ))}
          </div>
        </Secao>

        <Secao titulo="Tipografia">
          {Object.entries(tx).map(([nome, estilo]) => (
            <div key={nome} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderBottom: borda, paddingBottom: 8 }}>
              <span style={estilo}>{nome === "valor" ? "R$ 500" : "Plus Jakarta"}</span>
              <small style={{ color: c.texto2 }}>{nome} · {estilo.fontSize}/{estilo.fontWeight}</small>
            </div>
          ))}
        </Secao>

        <Secao titulo="Botões">
          <button type="button" style={{ ...botao, border: 0, background: c.preto, color: c.branco }}>Continuar com Google</button>
          <button type="button" style={{ ...botao, border: borda, background: c.branco, color: c.verde }}><Phone size={18} /> Continuar com telefone</button>
        </Secao>

        <Secao titulo="Campo e abas">
          <div style={{ ...linha, height: altura.botao, padding: "0 7px 0 20px", border: borda, borderRadius: raio.pill }}>
            <Mail size={19} />
            <input aria-label="E-mail" placeholder="Digite seu e-mail" style={{ flex: 1, minWidth: 0, border: 0, font: "inherit", ...tx.corpo }} />
            <span className="toque-p" style={{ ...redondo(38, c.verde), color: c.branco }}><ArrowRight size={20} /></span>
          </div>
          <div style={{ ...linha, justifyContent: "space-between" }}>
            <span className="toque-p" style={{ ...redondo(altura.toque, c.verde), color: c.branco, fontWeight: 700 }}>L</span>
            <div style={{ flex: 1, display: "flex", height: altura.toque, padding: 3, border: borda, borderRadius: raio.pill }}>
              {["Crédito", "Investir"].map((a) => (
                <button key={a} type="button" aria-pressed={aba === a} onClick={() => setAba(a)}
                  style={{ flex: 1, border: 0, borderRadius: raio.pill, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", background: aba === a ? c.verde : "transparent", color: aba === a ? c.branco : c.texto2 }}>
                  {a}
                </button>
              ))}
            </div>
            <span className="toque-p" style={{ ...redondo(altura.toque, c.branco), border: borda }}><Bell size={19} /></span>
          </div>
        </Secao>

        <Secao titulo="Estados do campo">
          <Campo rotulo="Erro" valor="nome@email" cor={c.erro} Icone={CircleAlert} msg="E-mail inválido. Confira o endereço." />
          <Campo rotulo="Sucesso" valor="nome@email.com" cor={c.sucesso} Icone={CircleCheck} msg="E-mail confirmado." />
          <Campo rotulo="Desativado" valor="nome@email.com" desativado />
        </Secao>

        <Secao titulo="Mensagens">
          <Aviso Icone={CircleAlert} cor={c.erro} fundo={c.erroFundo} titulo="Não foi possível concluir" texto="Verifique sua conexão." acao="Tentar de novo" />
          <Aviso Icone={TriangleAlert} cor={c.alerta} fundo={c.alertaFundo} titulo="Atenção" texto="Sua parcela vence amanhã." />
          <Aviso Icone={CircleCheck} cor={c.sucesso} fundo={c.sucessoFundo} titulo="Tudo certo" texto="Pedido enviado." />
          <Aviso Icone={Info} cor={c.verde} fundo={c.azul} titulo="Em análise" texto="Avisaremos quando houver resposta." />
        </Secao>

        <Secao titulo="Toast">
          {Object.keys(TOASTS).map((tipo) => (
            <button key={tipo} type="button" onClick={() => setAviso({ tipo, id: Date.now() })}
              style={{ ...botao, border: borda, background: c.branco, color: c.verde }}>
              Mostrar {tipo.toLowerCase()}
            </button>
          ))}
          {aviso && <Toast key={aviso.id} tipo={aviso.tipo} onFechar={() => setAviso(null)} />}
        </Secao>

        <Secao titulo="Valor e bottom sheet">
          <Pedido onOk={() => setAviso({ tipo: "Sucesso", id: Date.now() })} />
        </Secao>

        <Secao titulo="Carregamento">
          <BotaoCarregando carregando>Confirmar</BotaoCarregando>
          <Esqueleto />
        </Secao>

        <Secao titulo="Selos de status">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {Object.keys(STATUS).map((s) => <Selo key={s} status={s} />)}
          </div>
          {Object.keys(STATUS).map((s, i) => (
            <div key={s} style={{ ...linha, justifyContent: "space-between", paddingBottom: 12, borderBottom: borda }}>
              <span>Parcela {i + 1}</span>
              <Selo status={s} />
            </div>
          ))}
        </Secao>

        <Secao titulo="Cartão de destaque">
          <div style={{ padding: 24, borderRadius: raio.destaque, background: c.verde, color: "#b5c4bb", fontSize: 14 }}>
            Limite disponível
            <div style={{ ...tx.valor, color: c.branco, margin: "6px 0 16px" }}>R$ 500</div>
            <div style={{ height: 6, borderRadius: raio.pill, background: "#ffffff26", marginBottom: 22 }}>
              <div style={{ width: "40%", height: "100%", borderRadius: raio.pill, background: c.branco }} />
            </div>
            <button type="button" style={{ ...botao, border: 0, background: c.branco, color: c.verde }}>Pedir empréstimo</button>
          </div>
        </Secao>

        <Secao titulo="Limite quase atingido">
          <CardLimite limite={500} usado={450} />
        </Secao>

        <Secao titulo="Limite esgotado">
          <CardLimite limite={500} usado={500} />
        </Secao>

        <Secao titulo="Sem limite disponível">
          <CardLimite limite={0} usado={0} />
        </Secao>

        <Secao titulo="Cards de dados">
          <Dado Icone={Wallet} fundo={c.azul} valor="R$ 0,00" legenda="disponível em conta" />
          <Dado Icone={Landmark} fundo={c.amarelo} valor="R$ 0" legenda="Nenhum empréstimo ativo" />
        </Secao>

        <Secao titulo="Parcela vencendo">
          <ResumoEmprestimos total={3107} parcela={1553} vencimento="2026-12-29" hoje={new Date(2026, 11, 26)} emAnalise={2} />
        </Secao>

        <Secao titulo="Parcela atrasada">
          <ResumoEmprestimos total={3107} parcela={1553} vencimento="2026-12-23" hoje={new Date(2026, 11, 26)} emAnalise={2} />
        </Secao>

        <Secao titulo="Meus Empréstimos">
          <ResumoEmprestimos total={3107} parcela={1553} vencimento="2027-01-22" hoje={new Date(2026, 11, 26)} emAnalise={2} />
          <Grupo titulo="Ativo" quantidade={1} />
          <CardEmprestimo valor={4000} porPeriodo={1553} periodo="mês" selo="Ativo" pago={1553} parcelas="3 meses" ciclo="Mensal" vence="vence 21 de fev. de 2027" taxa="16.5%" total={4660} />
          <Grupo titulo="Em captação" quantidade={2} />
          <CardEmprestimo valor={1500} porPeriodo={56} periodo="dia" selo="Em captação há 12h" captado={0} parcelas="30 dias" ciclo="Diário" taxa="11.8%" total={1677} />
          <CardEmprestimo valor={2500} porPeriodo={476} periodo="semana" selo="Em captação há 1 dia" captado={1200} parcelas="6 semanas" ciclo="Semanal" taxa="14.2%" total={2855} />
        </Secao>
      </div>
    </main>
  );
}
