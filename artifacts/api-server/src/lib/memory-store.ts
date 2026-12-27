import bcrypt from "bcryptjs";
import type {
  LoanCycle,
  LoanStatus,
  InstallmentStatus,
  PositionStatus,
  FundingOrderOfferStatus,
  WalletTransactionDirection,
  WalletTransactionStatus,
  WalletTransactionType,
  NotificationKind,
} from "@workspace/db";

export interface MemUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemUserProfile {
  userId: string;
  cpf?: string | null;
  birthDate?: string | null;
  phone?: string | null;
  zipCode?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  updatedAt: Date;
}

export interface MemWallet {
  id: string;
  userId: string;
  type: string;
  balanceCents: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemWalletTransaction {
  id: string;
  walletId: string;
  type: WalletTransactionType;
  direction: WalletTransactionDirection;
  amountCents: number;
  status: WalletTransactionStatus;
  pixKey: string | null;
  description: string | null;
  referenceId: string | null;
  createdAt: Date;
}

export interface MemBorrowerProfile {
  id: string;
  userId: string;
  status: "pending_review" | "active" | "suspended";
  documentStatus: "pending" | "under_review" | "approved" | "rejected";
  creditLimitCents: number;
  usedCreditCents: number;
  creditScore: number | null;
  riskTier: "aa" | "a" | "b" | "c" | "d" | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemInvestorProfile {
  id: string;
  userId: string;
  status: "pending_review" | "active" | "suspended";
  createdAt: Date;
  updatedAt: Date;
}

export interface MemLoan {
  id: string;
  borrowerId: string;
  amountCents: number;
  interestRatePct: number;
  termDays: number;
  cycle: LoanCycle;
  installmentsTotal: number;
  status: LoanStatus;
  contractId: string;
  grantedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemLoanInstallment {
  id: string;
  loanId: string;
  installmentNumber: number;
  dueDate: string;
  amountCents: number;
  status: InstallmentStatus;
  paidAt: Date | null;
  createdAt: Date;
}

export interface MemLoanEvent {
  id: string;
  loanId: string;
  eventType: string;
  actorId?: string | null;
  actorType: string;
  payload?: Record<string, unknown>;
  occurredAt: Date;
}

export interface MemOffer {
  id: string;
  loanId: string;
  investorId: string;
  minAmountCents: number;
  maxAmountCents: number;
  acceptedAmountCents: number | null;
  ratePct: number;
  status: FundingOrderOfferStatus;
  sentAt: Date;
  expiresAt: Date;
  respondedAt: Date | null;
  pushDismissedAt: Date | null;
  escalationRound: number;
  createdAt: Date;
}

export interface MemPosition {
  id: string;
  fundingOrderOfferId: string | null;
  parentPositionId: string | null;
  loanId: string;
  investorId: string;
  principalBalanceCents: number;
  originalPrincipalCents: number;
  totalReturnedCents: number;
  ratePct: number;
  walletTransactionId: string | null;
  status: PositionStatus;
  createdAt: Date;
}

export interface MemDistribution {
  id: string;
  positionId: string;
  amountCents: number;
  interestCents: number;
  principalCents: number;
  distributedAt: Date;
}

export interface MemPushToken {
  id: string;
  investorId: string;
  token: string;
  updatedAt: Date;
}

export interface MemNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  description: string;
  route: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface MemPasswordResetToken {
  id: string;
  userId: string;
  channel: "email" | "phone" | "session";
  targetHash: string;
  tokenHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function dateOffset(daysOffset: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d;
}

function createSeededStore() {
  const rafaelPasswordHash = bcrypt.hashSync("notha1234", 10);
  const rafaelId = "user-rafael-1";
  const otherBorrowerUserId = "user-marina-2";
  const otherInvestorUserId = "user-lucas-3";

  const users: MemUser[] = [
    {
      id: rafaelId,
      name: "Rafael Silva",
      email: "rafael@notha.com.br",
      phone: "11998765432",
      emailVerifiedAt: dateOffset(-90),
      phoneVerifiedAt: null,
      passwordHash: rafaelPasswordHash,
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-2),
    },
    {
      id: otherBorrowerUserId,
      name: "Marina Costa",
      email: "marina@notha.com.br",
      phone: null,
      emailVerifiedAt: dateOffset(-60),
      phoneVerifiedAt: null,
      passwordHash: rafaelPasswordHash,
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
    {
      id: otherInvestorUserId,
      name: "Lucas Mendes",
      email: "lucas@notha.com.br",
      phone: null,
      emailVerifiedAt: dateOffset(-60),
      phoneVerifiedAt: null,
      passwordHash: rafaelPasswordHash,
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const userProfiles: MemUserProfile[] = [
    {
      userId: rafaelId,
      cpf: "123.456.789-00",
      birthDate: "1993-04-12",
      phone: "(11) 99876-5432",
      zipCode: "01310-100",
      street: "Av. Paulista",
      streetNumber: "1000",
      complement: "Apto 42",
      neighborhood: "Bela Vista",
      city: "São Paulo",
      state: "SP",
      updatedAt: dateOffset(-10),
    },
  ];

  const wallets: MemWallet[] = [
    {
      id: "wallet-rafael-1",
      userId: rafaelId,
      type: "main",
      balanceCents: 850000, // R$ 8.500,00
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-1),
    },
    {
      id: "wallet-lucas-3",
      userId: otherInvestorUserId,
      type: "main",
      balanceCents: 1200000, // R$ 12.000,00
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const walletTransactions: MemWalletTransaction[] = [
    {
      id: "tx-1",
      walletId: "wallet-rafael-1",
      type: "deposit",
      direction: "credit",
      amountCents: 300000,
      status: "completed",
      pixKey: "rafael@notha.com.br",
      description: "Depósito via Pix",
      referenceId: null,
      createdAt: dateOffset(-2),
    },
    {
      id: "tx-2",
      walletId: "wallet-rafael-1",
      type: "investment_return",
      direction: "credit",
      amountCents: 64000,
      status: "completed",
      pixKey: null,
      description: "Retorno de parcela EMP-2026-41002",
      referenceId: "pos-1",
      createdAt: dateOffset(-5),
    },
    {
      id: "tx-3",
      walletId: "wallet-rafael-1",
      type: "loan_payment",
      direction: "debit",
      amountCents: 27570,
      status: "completed",
      pixKey: null,
      description: "Pagamento de parcela EMP-2026-90214",
      referenceId: "loan-rafael-1",
      createdAt: dateOffset(-7),
    },
    {
      id: "tx-4",
      walletId: "wallet-rafael-1",
      type: "withdrawal",
      direction: "debit",
      amountCents: 150000,
      status: "completed",
      pixKey: "rafael@notha.com.br",
      description: "Saque via Pix",
      referenceId: null,
      createdAt: dateOffset(-14),
    },
  ];

  const borrowerProfiles: MemBorrowerProfile[] = [
    {
      id: "borrower-rafael-1",
      userId: rafaelId,
      status: "active",
      documentStatus: "approved",
      creditLimitCents: 1500000, // R$ 15.000,00
      usedCreditCents: 320000,   // R$ 3.200,00
      creditScore: 840,
      riskTier: "a",
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-1),
    },
    {
      id: "borrower-marina-2",
      userId: otherBorrowerUserId,
      status: "active",
      documentStatus: "approved",
      creditLimitCents: 1000000,
      usedCreditCents: 500000,
      creditScore: 790,
      riskTier: "b",
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const investorProfiles: MemInvestorProfile[] = [
    {
      id: "investor-rafael-1",
      userId: rafaelId,
      status: "active",
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
    {
      id: "investor-lucas-3",
      userId: otherInvestorUserId,
      status: "active",
      createdAt: dateOffset(-60),
      updatedAt: dateOffset(-1),
    },
  ];

  const loans: MemLoan[] = [
    {
      id: "loan-rafael-1",
      borrowerId: "borrower-rafael-1",
      amountCents: 320000,
      interestRatePct: 1200, // 12%
      termDays: 90,
      cycle: "semanal",
      installmentsTotal: 13,
      status: "active",
      contractId: "EMP-2026-90214",
      grantedAt: dateOffset(-42),
      createdAt: dateOffset(-45),
      updatedAt: dateOffset(-7),
    },
    {
      id: "loan-rafael-2",
      borrowerId: "borrower-rafael-1",
      amountCents: 180000,
      interestRatePct: 1400, // 14%
      termDays: 60,
      cycle: "mensal",
      installmentsTotal: 2,
      status: "settled",
      contractId: "EMP-2026-50077",
      grantedAt: dateOffset(-70),
      createdAt: dateOffset(-73),
      updatedAt: dateOffset(-10),
    },
    // Empréstimos de outros tomadores para o investidor Rafael investir/acompanhar
    {
      id: "loan-market-1",
      borrowerId: "borrower-marina-2",
      amountCents: 400000,
      interestRatePct: 1650, // 16.5%
      termDays: 90,
      cycle: "mensal",
      installmentsTotal: 3,
      status: "active",
      contractId: "EMP-2026-41002",
      grantedAt: dateOffset(-32),
      createdAt: dateOffset(-35),
      updatedAt: dateOffset(-2),
    },
    {
      id: "loan-market-2",
      borrowerId: "borrower-marina-2",
      amountCents: 250000,
      interestRatePct: 1420, // 14.2%
      termDays: 45,
      cycle: "semanal",
      installmentsTotal: 6,
      status: "funding",
      contractId: "EMP-2026-70398",
      grantedAt: null,
      createdAt: dateOffset(-1),
      updatedAt: dateOffset(-1),
    },
    {
      id: "loan-market-3",
      borrowerId: "borrower-marina-2",
      amountCents: 150000,
      interestRatePct: 1180, // 11.8%
      termDays: 30,
      cycle: "diario",
      installmentsTotal: 30,
      status: "funding",
      contractId: "EMP-2026-70451",
      grantedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const loanInstallments: MemLoanInstallment[] = [
    // Parcelas do empréstimo ativo do Rafael (13 semanais, 6 pagas)
    ...Array.from({ length: 13 }, (_, idx) => {
      const n = idx + 1;
      const isPaid = n <= 6;
      return {
        id: `inst-r1-${n}`,
        loanId: "loan-rafael-1",
        installmentNumber: n,
        dueDate: isoDateOffset(-42 + n * 7),
        amountCents: 27570,
        status: (isPaid ? "paid" : "pending") as InstallmentStatus,
        paidAt: isPaid ? dateOffset(-42 + n * 7) : null,
        createdAt: dateOffset(-42),
      };
    }),
    // Parcelas do empréstimo quitado do Rafael
    ...[1, 2].map((n) => ({
      id: `inst-r2-${n}`,
      loanId: "loan-rafael-2",
      installmentNumber: n,
      dueDate: isoDateOffset(-70 + n * 30),
      amountCents: 102600,
      status: "paid" as InstallmentStatus,
      paidAt: dateOffset(-70 + n * 30),
      createdAt: dateOffset(-70),
    })),
    // Parcelas do ativo investido pelo Rafael (loan-market-1, 3 mensais, 1 paga)
    ...[1, 2, 3].map((n) => {
      const isPaid = n === 1;
      return {
        id: `inst-m1-${n}`,
        loanId: "loan-market-1",
        installmentNumber: n,
        dueDate: isoDateOffset(-32 + n * 30),
        amountCents: 155333,
        status: (isPaid ? "paid" : "pending") as InstallmentStatus,
        paidAt: isPaid ? dateOffset(-2) : null,
        createdAt: dateOffset(-32),
      };
    }),
  ];

  const loanEvents: MemLoanEvent[] = [
    {
      id: "ev-1",
      loanId: "loan-rafael-1",
      eventType: "loan_funding_started",
      actorType: "system",
      occurredAt: dateOffset(-44),
    },
    {
      id: "ev-2",
      loanId: "loan-market-2",
      eventType: "loan_funding_started",
      actorType: "system",
      occurredAt: dateOffset(-1),
    },
    {
      id: "ev-3",
      loanId: "loan-market-3",
      eventType: "loan_funding_started",
      actorType: "system",
      occurredAt: new Date(),
    },
  ];

  const offers: MemOffer[] = [
    {
      id: "offer-1",
      loanId: "loan-market-2",
      investorId: "investor-rafael-1",
      minAmountCents: 25000,
      maxAmountCents: 100000,
      acceptedAmountCents: null,
      ratePct: 1420,
      status: "pending",
      sentAt: dateOffset(-1),
      expiresAt: dateOffset(2),
      respondedAt: null,
      pushDismissedAt: null,
      escalationRound: 1,
      createdAt: dateOffset(-1),
    },
    {
      id: "offer-2",
      loanId: "loan-market-3",
      investorId: "investor-rafael-1",
      minAmountCents: 20000,
      maxAmountCents: 75000,
      acceptedAmountCents: null,
      ratePct: 1180,
      status: "pending",
      sentAt: new Date(),
      expiresAt: dateOffset(2),
      respondedAt: null,
      pushDismissedAt: null,
      escalationRound: 1,
      createdAt: new Date(),
    },
  ];

  const positions: MemPosition[] = [
    {
      id: "pos-1",
      fundingOrderOfferId: null,
      parentPositionId: null,
      loanId: "loan-market-1",
      investorId: "investor-rafael-1",
      principalBalanceCents: 133334,
      originalPrincipalCents: 200000,
      totalReturnedCents: 77667,
      ratePct: 1650,
      walletTransactionId: null,
      status: "active",
      createdAt: dateOffset(-32),
    },
    {
      id: "pos-2",
      fundingOrderOfferId: null,
      parentPositionId: null,
      loanId: "loan-market-2",
      investorId: "investor-lucas-3",
      principalBalanceCents: 120000,
      originalPrincipalCents: 120000,
      totalReturnedCents: 0,
      ratePct: 1420,
      walletTransactionId: null,
      status: "reserved",
      createdAt: dateOffset(-1),
    },
  ];

  const distributions: MemDistribution[] = [
    {
      id: "dist-1",
      positionId: "pos-1",
      amountCents: 77667,
      interestCents: 11001,
      principalCents: 66666,
      distributedAt: dateOffset(-2),
    },
  ];

  const revokedTokens = new Set<string>();
  const pushTokens: MemPushToken[] = [];

  const notifications: MemNotification[] = [
    {
      id: "notif-rafael-1",
      userId: rafaelId,
      kind: "oferta",
      title: "Nova oferta de investimento",
      description: "Oferta de até R$ 750,00 no contrato EMP-2026-70451 a 11,80%.",
      route: "/oferta-detalhe?id=offer-2",
      readAt: null,
      createdAt: new Date(),
    },
    {
      id: "notif-rafael-2",
      userId: rafaelId,
      kind: "vencimento",
      title: "Próxima parcela em aberto",
      description: "Parcela nº 7 de R$ 275,70 do contrato EMP-2026-90214 vence em breve.",
      route: "/emprestimo-detalhe?id=loan-rafael-1",
      readAt: null,
      createdAt: dateOffset(-1),
    },
    {
      id: "notif-rafael-3",
      userId: rafaelId,
      kind: "deposito",
      title: "Depósito recebido",
      description: "R$ 3.000,00 foram creditados no seu saldo via Pix.",
      route: "/conta",
      readAt: dateOffset(-2),
      createdAt: dateOffset(-2),
    },
    {
      id: "notif-rafael-4",
      userId: rafaelId,
      kind: "transferencia",
      title: "Saque realizado",
      description: "R$ 1.500,00 enviados para rafael@notha.com.br via Pix.",
      route: "/conta",
      readAt: dateOffset(-14),
      createdAt: dateOffset(-14),
    },
    {
      id: "notif-marina-1",
      userId: otherBorrowerUserId,
      kind: "emprestimo",
      title: "Empréstimo em captação",
      description: "Seu pedido EMP-2026-70451 de R$ 1.500,00 está captando recursos.",
      route: "/emprestimo-detalhe?id=loan-market-3",
      readAt: null,
      createdAt: new Date(),
    },
    {
      id: "notif-marina-2",
      userId: otherBorrowerUserId,
      kind: "emprestimo",
      title: "Empréstimo em captação",
      description: "Seu pedido EMP-2026-70398 de R$ 2.500,00 está captando recursos.",
      route: "/emprestimo-detalhe?id=loan-market-2",
      readAt: null,
      createdAt: dateOffset(-1),
    },
    {
      id: "notif-marina-3",
      userId: otherBorrowerUserId,
      kind: "vencimento",
      title: "Parcela paga com sucesso",
      description: "Recebemos o pagamento da parcela nº 1 de R$ 1.553,33 do contrato EMP-2026-41002.",
      route: "/emprestimo-detalhe?id=loan-market-1",
      readAt: dateOffset(-2),
      createdAt: dateOffset(-2),
    },
    {
      id: "notif-lucas-1",
      userId: otherInvestorUserId,
      kind: "oferta",
      title: "Investimento reservado",
      description: "Sua participação de R$ 1.200,00 em EMP-2026-70398 foi reservada.",
      route: "/ativo-detalhe?id=pos-2",
      readAt: dateOffset(-1),
      createdAt: dateOffset(-1),
    },
  ];

  return {
    users,
    userProfiles,
    wallets,
    walletTransactions,
    borrowerProfiles,
    investorProfiles,
    loans,
    loanInstallments,
    loanEvents,
    offers,
    positions,
    distributions,
    revokedTokens,
    pushTokens,
    notifications,
    passwordResetTokens: [] as MemPasswordResetToken[],
  };
}

export const memoryStore = createSeededStore();
