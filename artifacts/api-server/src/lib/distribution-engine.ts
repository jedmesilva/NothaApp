/**
 * Adaptador compatível para o Motor de Precificação e Leilão P2P Fracionado.
 * Delega o despacho exclusivo 1-a-1 ao `auctionEngine`.
 */
import { auctionEngine } from "./auction/index.js";

export interface DistributionResult {
  loanId: string;
  offersCreated: number;
  totalOfferedCents: number;
  investors: Array<{ investorId: string; amountCents: number }>;
  message?: string;
}

export async function runDistribution(loanId: string): Promise<DistributionResult> {
  const dispatched = await auctionEngine.dispatchNextOffer(loanId);

  if (!dispatched) {
    return {
      loanId,
      offersCreated: 0,
      totalOfferedCents: 0,
      investors: [],
      message: "Nenhum credor elegível encontrado para os limites e regras anti-gaming atuais",
    };
  }

  return {
    loanId,
    offersCreated: 1,
    totalOfferedCents: dispatched.offerAmountCents,
    investors: [
      {
        investorId: dispatched.lenderId,
        amountCents: dispatched.offerAmountCents,
      },
    ],
  };
}
