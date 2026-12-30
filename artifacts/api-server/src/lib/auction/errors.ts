export type AuctionErrorCode =
  | "loan_not_found"
  | "offer_not_found"
  | "offer_forbidden"
  | "investor_not_found"
  | "loan_already_funded"
  | "insufficient_remaining_amount"
  | "offer_already_resolved"
  | "offer_expired"
  | "idempotency_conflict"
  | "regulatory_limit_exceeded"
  | "insufficient_wallet_balance"
  | "invalid_amount"
  | "invalid_state_transition"
  | "min_platform_spread_violated"
  | "no_eligible_lender"
  | "quote_not_found"
  | "quote_expired";

export class AuctionDomainError extends Error {
  readonly code: AuctionErrorCode;
  readonly httpStatus: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: AuctionErrorCode,
    httpStatus: number,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AuctionDomainError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }

  toJSON(): { error: string; code: AuctionErrorCode; details?: Record<string, unknown> } {
    return {
      error: this.message,
      code: this.code,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}

export function isAuctionDomainError(err: unknown): err is AuctionDomainError {
  return err instanceof AuctionDomainError;
}

/**
 * Mapeia ERRCODE / mensagens levantadas pelo PostgreSQL (`RAISE EXCEPTION`)
 * para erros de domínio HTTP 409 / 422 estruturados.
 */
export function mapPgErrorToDomainError(err: unknown): AuctionDomainError | null {
  const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } } | null;
  const msg = String(e?.cause?.message ?? e?.message ?? "");

  if (msg.includes("regulatory_limit_exceeded")) {
    return new AuctionDomainError(
      "regulatory_limit_exceeded",
      422,
      "Limite regulatório SEP de R$ 15.000,00 por par credor-tomador excedido para investidor não qualificado.",
    );
  }
  if (msg.includes("insufficient_wallet_balance")) {
    return new AuctionDomainError(
      "insufficient_wallet_balance",
      422,
      "Saldo disponível insuficiente na carteira para aceitar esta fração.",
    );
  }
  if (msg.includes("min_platform_spread_violated")) {
    return new AuctionDomainError(
      "min_platform_spread_violated",
      422,
      "A taxa oferecida viola o piso mínimo de spread da plataforma.",
    );
  }
  if (msg.includes("loan_already_funded")) {
    return new AuctionDomainError("loan_already_funded", 409, "Este empréstimo já atingiu 100% de captação.");
  }
  if (msg.includes("insufficient_remaining_amount")) {
    return new AuctionDomainError(
      "insufficient_remaining_amount",
      409,
      "O valor informado excede o saldo remanescente do empréstimo.",
    );
  }
  if (msg.includes("offer_already_resolved")) {
    return new AuctionDomainError("offer_already_resolved", 409, "Esta oferta já foi respondida ou encerrada.");
  }
  if (msg.includes("offer_expired")) {
    return new AuctionDomainError(
      "offer_expired",
      409,
      "Esta oferta expirou além do período de tolerância (grace period).",
    );
  }
  if (msg.includes("offer_forbidden")) {
    return new AuctionDomainError("offer_forbidden", 403, "Oferta não pertence ao credor autenticado.");
  }
  if (msg.includes("offer_not_found")) {
    return new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");
  }
  if (msg.includes("loan_not_found")) {
    return new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");
  }
  if (msg.includes("investor_not_found")) {
    return new AuctionDomainError("investor_not_found", 404, "Perfil de investidor não encontrado.");
  }
  if (msg.includes("invalid_amount")) {
    return new AuctionDomainError("invalid_amount", 422, "Valor de fração inválido.");
  }
  return null;
}
