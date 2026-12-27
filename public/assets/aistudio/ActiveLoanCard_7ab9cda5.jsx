const FONT = "'Plus Jakarta Sans', system-ui, sans-serif";
const INK = "#15301F";
const MUTED = "#57665F";
const BORDER = "#D4D6D5";
const TRACK = "#EEF0EF";

const brl = (v) =>
  "R$\u00a0" +
  v.toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });

export default function ActiveLoanCard({
  amount = 4000,
  paid = 1553,
  total = 4660,
  installments = 3,
  installmentValue = 1553,
  cycle = "mensais", // "diárias" | "semanais" | "mensais"
  endDate = "21 fev 2027",
}) {
  const rate = ((total - amount) / amount) * 100;
  const progress = Math.min(100, (paid * 100) / total);
  const percent = Math.floor(progress);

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
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          Ativo
        </span>
        <span style={{ color: MUTED }}>termina em {endDate}</span>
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
        style={{ height: 10, marginTop: 28, borderRadius: 999, background: TRACK, overflow: "hidden" }}
      >
        <div style={{ width: `${progress}%`, height: "100%", background: INK }} />
      </div>

      <div style={{ fontSize: 19, lineHeight: "24px", fontWeight: 800, marginTop: 10 }}>
        {percent}% pago
      </div>
    </div>
  );
}
