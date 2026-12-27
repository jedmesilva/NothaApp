const FONT = "'Plus Jakarta Sans', system-ui, sans-serif";
const INK = "#15301F";
const MUTED = "#57665F";
const BORDER = "#D4D6D5";
const TRACK = "#EEF0EF";

// Âmbar e vermelho são reservados para os estados de vencimento
const TONES = {
  vencendo: { text: "#B45309", fill: "#F59E0B", onFill: INK },
  atrasada: { text: "#B91C1C", fill: "#DC2626", onFill: "#FFFFFF" },
};

const ICONS = {
  ativo: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
  vencendo: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  atrasada: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5M12 16.5h.01" />
    </>
  ),
};

const brl = (v) =>
  "R$\u00a0" +
  v.toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });

const statusLabel = (status, days) => {
  if (status === "atrasada") return `Atrasada há ${days} ${days === 1 ? "dia" : "dias"}`;
  if (status === "vencendo") {
    if (days === 0) return "Vence hoje";
    if (days === 1) return "Vence amanhã";
    return `Vence em ${days} dias`;
  }
  return "Ativo";
};

export function ActiveLoanCard({
  status = "ativo", // "ativo" | "vencendo" | "atrasada"
  days = 0, // dias até vencer ou dias de atraso
  dueDate = "21 jan",
  dueAmount, // valor a pagar agora, já com multa e juros
  onPay,
  amount = 4000,
  paid = 1553,
  total = 4660,
  installments = 3,
  installmentValue = 1553,
  cycle = "mensais", // "diárias" | "semanais" | "mensais"
  endDate = "21 fev 2027",
}) {
  const tone = TONES[status];
  const toPay = dueAmount ?? installmentValue;
  const rate = ((total - amount) / amount) * 100;
  const progress = Math.min(100, (paid * 100) / total);
  const percent = Math.floor(progress);
  const dueShare = Math.min(100 - progress, (toPay * 100) / total);

  const dateText = {
    ativo: `termina em ${endDate}`,
    vencendo: `dia ${dueDate}`,
    atrasada: `venceu ${dueDate}`,
  }[status];

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 413,
        boxSizing: "border-box",
        padding: "28px 28px 26px",
        background: "#FFFFFF",
        border: `1px solid ${BORDER}`,
        borderRadius: 32,
        fontFamily: FONT,
        color: INK,
      }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;700;800&display=swap');`}</style>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 16, lineHeight: "22px" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, color: tone?.text ?? INK }}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {ICONS[status]}
          </svg>
          {statusLabel(status, days)}
        </span>
        <span style={{ color: MUTED }}>{dateText}</span>
      </div>

      <div style={{ fontSize: 55, lineHeight: "64px", fontWeight: 800, letterSpacing: "-0.01em", marginTop: 18 }}>
        {brl(amount)}
      </div>

      <div style={{ fontSize: 19, lineHeight: "26px", color: MUTED, marginTop: 4 }}>
        {installments} parcelas {cycle} de{" "}
        <strong style={{ fontWeight: 800, color: INK }}>{brl(installmentValue)}</strong>
      </div>

      <div style={{ fontSize: 16, lineHeight: "24px", color: MUTED, marginTop: 2 }}>
        Total {brl(total)} ({rate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% no período)
      </div>

      <div
        role="progressbar"
        aria-label="Valor pago"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        style={{
          display: "flex",
          gap: 2,
          height: 10,
          marginTop: 28,
          borderRadius: 999,
          background: TRACK,
          overflow: "hidden",
        }}
      >
        <div style={{ width: `${progress}%`, background: INK }} />
        {tone && <div style={{ width: `${dueShare}%`, background: tone.fill }} />}
      </div>

      <div style={{ fontSize: 19, lineHeight: "24px", fontWeight: 800, marginTop: 10 }}>
        {percent}% pago
      </div>

      {tone && (
        <button
          type="button"
          onClick={onPay}
          style={{
            width: "100%",
            height: 52,
            marginTop: 22,
            border: "none",
            borderRadius: 999,
            background: tone.fill,
            color: tone.onFill,
            fontFamily: FONT,
            fontSize: 17,
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          Pagar {brl(toPay)}
        </button>
      )}
    </div>
  );
}

export default function Preview() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 16,
        padding: 16,
        background: "#F4F5F4",
      }}
    >
      <ActiveLoanCard status="vencendo" days={3} />
      <ActiveLoanCard status="atrasada" days={2} />
    </div>
  );
}
