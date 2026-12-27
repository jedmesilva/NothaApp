const FONT = "'Plus Jakarta Sans', system-ui, sans-serif";
const INK = "#19191B";
const GRAY = "#626268";
const LINE = "#E4E4E7";

const brl = (v) =>
  "R$\u00a0" +
  v.toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });

export default function LoanCardV2({
  hours = 23,
  amount = 1500,
  raised = 0,
  installments = 30,
  installmentValue = 56,
  total = Math.round(installments * installmentValue * 100) / 100,
}) {
  const rate = ((total - amount) / amount) * 100;
  const progress = Math.min(100, (raised * 100) / amount);
  const percent = raised > 0 && progress < 1 ? "<1" : Math.floor(progress);

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 413,
        boxSizing: "border-box",
        padding: "28px 28px 26px",
        background: "#FFFFFF",
        border: `1px solid ${LINE}`,
        borderRadius: 32,
        fontFamily: FONT,
        color: INK,
      }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;700;800&display=swap');`}</style>

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, lineHeight: "22px" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: INK }} />
          Em captação
        </span>
        <span style={{ color: GRAY }}>há {hours}h</span>
      </div>

      <div style={{ fontSize: 55, lineHeight: "64px", fontWeight: 800, letterSpacing: "-0.01em", marginTop: 18 }}>
        {brl(amount)}
      </div>

      <div style={{ fontSize: 19, lineHeight: "26px", color: GRAY, marginTop: 4 }}>
        {installments} parcelas diárias de{" "}
        <strong style={{ fontWeight: 800, color: INK }}>{brl(installmentValue)}</strong>
      </div>

      <div style={{ fontSize: 16, lineHeight: "24px", color: GRAY, marginTop: 2 }}>
        Total {brl(total)} ({rate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% no período)
      </div>

      <div
        role="progressbar"
        aria-label="Valor captado"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.floor(progress)}
        style={{ height: 10, marginTop: 28, borderRadius: 999, background: LINE, overflow: "hidden" }}
      >
        <div style={{ width: `${progress}%`, height: "100%", borderRadius: 999, background: INK }} />
      </div>

      <div style={{ fontSize: 19, lineHeight: "24px", fontWeight: 800, marginTop: 10 }}>
        {percent}% captado
      </div>
    </div>
  );
}
