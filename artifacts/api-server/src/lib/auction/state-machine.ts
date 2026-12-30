import type { LoanAuctionStatus, OfferEventStatus, FundingOrderOfferStatus } from "@workspace/db";
import { AuctionDomainError } from "./errors.js";

/**
 * Transições válidas da máquina de estados do leilão (`loans.auction_status`).
 */
export const LOAN_AUCTION_TRANSITIONS: Readonly<Record<LoanAuctionStatus, readonly LoanAuctionStatus[]>> = {
  DRAFT: ["OPEN", "CANCELLED"],
  OPEN: ["FUNDING", "FUNDED", "EXPIRED", "CANCELLED"],
  FUNDING: ["FUNDING", "FUNDED", "EXPIRED", "CANCELLED"],
  FUNDED: [],
  EXPIRED: [],
  CANCELLED: [],
};

/**
 * Transições válidas de eventos de oferta (`offer_events.status`).
 * Uma vez resolvida (`ACCEPTED`, `REJECTED`, `INACTIVE_EXPIRED`, `CANCELLED_OVERFUND`),
 * a oferta é terminal e não aceita nova transição.
 */
export const OFFER_EVENT_TRANSITIONS: Readonly<Record<OfferEventStatus, readonly OfferEventStatus[]>> = {
  SENT: ["ACCEPTED", "REJECTED", "INACTIVE_EXPIRED", "CANCELLED_OVERFUND"],
  ACCEPTED: [],
  REJECTED: [],
  INACTIVE_EXPIRED: [],
  CANCELLED_OVERFUND: [],
};

export function canTransitionLoanAuction(from: LoanAuctionStatus, to: LoanAuctionStatus): boolean {
  return LOAN_AUCTION_TRANSITIONS[from].includes(to);
}

export function assertLoanAuctionTransition(from: LoanAuctionStatus, to: LoanAuctionStatus): void {
  if (!canTransitionLoanAuction(from, to)) {
    throw new AuctionDomainError(
      "invalid_state_transition",
      422,
      `Transição inválida de status do leilão: ${from} -> ${to}.`,
      { from, to, entity: "loan_auction" },
    );
  }
}

export function canTransitionOfferEvent(from: OfferEventStatus, to: OfferEventStatus): boolean {
  return OFFER_EVENT_TRANSITIONS[from].includes(to);
}

export function assertOfferEventTransition(from: OfferEventStatus, to: OfferEventStatus): void {
  if (!canTransitionOfferEvent(from, to)) {
    throw new AuctionDomainError(
      "invalid_state_transition",
      422,
      `Transição inválida de status da oferta: ${from} -> ${to}.`,
      { from, to, entity: "offer_event" },
    );
  }
}

export function offerStatusToEventStatus(status: FundingOrderOfferStatus): OfferEventStatus {
  switch (status) {
    case "pending":
      return "SENT";
    case "accepted":
      return "ACCEPTED";
    case "rejected":
      return "REJECTED";
    case "expired":
      return "INACTIVE_EXPIRED";
    case "cancelled_overfund":
      return "CANCELLED_OVERFUND";
  }
}

export function eventStatusToOfferStatus(status: OfferEventStatus): FundingOrderOfferStatus {
  switch (status) {
    case "SENT":
      return "pending";
    case "ACCEPTED":
      return "accepted";
    case "REJECTED":
      return "rejected";
    case "INACTIVE_EXPIRED":
      return "expired";
    case "CANCELLED_OVERFUND":
      return "cancelled_overfund";
  }
}
