import { eq, inArray } from "drizzle-orm";
import {
  db,
  hasDatabase,
  notificationsTable,
  usersTable,
  borrowerProfilesTable,
  investorProfilesTable,
  loansTable,
  loanInstallmentsTable,
  fundingOrderOffersTable,
  walletsTable,
  walletTransactionsTable,
  type NotificationKind,
} from "@workspace/db";
import { memoryStore } from "./memory-store.js";

export function formatCentsBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type DbExecutor = Pick<typeof db, "insert">;

export interface CreateNotificationInput {
  userId: string;
  kind: NotificationKind;
  title: string;
  description: string;
  route?: string | null;
  readAt?: Date | null;
  createdAt?: Date;
}

export async function createNotification(
  input: CreateNotificationInput,
  executor?: DbExecutor,
) {
  const now = input.createdAt ?? new Date();
  if (!hasDatabase) {
    const item = {
      id: crypto.randomUUID(),
      userId: input.userId,
      kind: input.kind,
      title: input.title,
      description: input.description,
      route: input.route ?? null,
      readAt: input.readAt ?? null,
      createdAt: now,
    };
    memoryStore.notifications.push(item);
    return item;
  }

  const target = executor ?? db;
  const [inserted] = await target
    .insert(notificationsTable)
    .values({
      userId: input.userId,
      kind: input.kind,
      title: input.title,
      description: input.description,
      route: input.route ?? null,
      readAt: input.readAt ?? null,
      createdAt: now,
    })
    .returning();

  return inserted;
}

/**
 * Se a tabela `notifications` ainda estiver vazia (ex.: primeira inicialização
 * após adicionar notificações reais), gera notificações iniciais verdadeiras
 * a partir dos registros reais existentes de cada usuário no banco.
 */
export async function seedNotificationsFromExistingDb(): Promise<boolean> {
  if (!hasDatabase) return false;

  const existing = await db
    .select({ id: notificationsTable.id })
    .from(notificationsTable)
    .limit(1);

  if (existing.length > 0) {
    return false;
  }

  const [users, borrowers, investors, wallets] = await Promise.all([
    db.select({ id: usersTable.id, createdAt: usersTable.createdAt }).from(usersTable),
    db.select().from(borrowerProfilesTable),
    db.select().from(investorProfilesTable),
    db.select().from(walletsTable),
  ]);

  if (users.length === 0) return false;

  const borrowerUserById = new Map(borrowers.map((b) => [b.id, b.userId]));
  const investorUserById = new Map(investors.map((inv) => [inv.id, inv.userId]));
  const walletUserById = new Map(wallets.map((w) => [w.id, w.userId]));

  const rows: Array<typeof notificationsTable.$inferInsert> = [];

  // Empréstimos reais existentes
  const loans = await db.select().from(loansTable);
  const loanById = new Map(loans.map((l) => [l.id, l]));

  for (const loan of loans) {
    const userId = borrowerUserById.get(loan.borrowerId);
    if (!userId) continue;

    if (loan.status === "pending_review") {
      rows.push({
        userId,
        kind: "emprestimo",
        title: "Solicitação em análise",
        description: `Seu pedido ${loan.contractId} de R$ ${formatCentsBRL(loan.amountCents)} está em análise.`,
        route: "/emprestimos",
        readAt: null,
        createdAt: loan.createdAt,
      });
    } else if (loan.status === "funding") {
      rows.push({
        userId,
        kind: "emprestimo",
        title: "Empréstimo em captação",
        description: `Seu pedido ${loan.contractId} de R$ ${formatCentsBRL(loan.amountCents)} está captando recursos.`,
        route: "/emprestimos",
        readAt: null,
        createdAt: loan.updatedAt ?? loan.createdAt,
      });
    } else if (loan.status === "active" || loan.status === "overdue") {
      rows.push({
        userId,
        kind: "emprestimo",
        title: "Empréstimo concedido",
        description: `Seu contrato ${loan.contractId} de R$ ${formatCentsBRL(loan.amountCents)} está ativo.`,
        route: "/emprestimos",
        readAt: loan.grantedAt ?? loan.updatedAt,
        createdAt: loan.grantedAt ?? loan.createdAt,
      });
    }
  }

  // Parcelas vencidas ou pendentes próximas do empréstimo
  if (loans.length > 0) {
    const installments = await db
      .select()
      .from(loanInstallmentsTable)
      .where(inArray(loanInstallmentsTable.status, ["overdue", "pending"]));

    const earliestPendingByLoan = new Map<string, (typeof installments)[number]>();
    for (const inst of installments) {
      if (inst.status === "overdue") {
        const loan = loanById.get(inst.loanId);
        const userId = loan ? borrowerUserById.get(loan.borrowerId) : undefined;
        if (userId && loan) {
          rows.push({
            userId,
            kind: "vencimento",
            title: "Parcela em atraso",
            description: `A parcela nº ${inst.installmentNumber} de R$ ${formatCentsBRL(inst.amountCents)} (${loan.contractId}) precisa de atenção.`,
            route: "/emprestimos",
            readAt: null,
            createdAt: inst.createdAt,
          });
        }
      } else if (inst.status === "pending") {
        const current = earliestPendingByLoan.get(inst.loanId);
        if (!current || inst.dueDate < current.dueDate) {
          earliestPendingByLoan.set(inst.loanId, inst);
        }
      }
    }

    for (const [loanId, inst] of earliestPendingByLoan.entries()) {
      const loan = loanById.get(loanId);
      const userId = loan ? borrowerUserById.get(loan.borrowerId) : undefined;
      if (userId && loan) {
        rows.push({
          userId,
          kind: "vencimento",
          title: "Próxima parcela em aberto",
          description: `Parcela nº ${inst.installmentNumber} de R$ ${formatCentsBRL(inst.amountCents)} (${loan.contractId}) prevista para ${inst.dueDate.split("-").reverse().join("/")}.`,
          route: "/emprestimos",
          readAt: null,
          createdAt: new Date(),
        });
      }
    }
  }

  // Ofertas pendentes para investidores
  const pendingOffers = await db
    .select()
    .from(fundingOrderOffersTable)
    .where(eq(fundingOrderOffersTable.status, "pending"));

  for (const offer of pendingOffers) {
    const userId = investorUserById.get(offer.investorId);
    const loan = loanById.get(offer.loanId);
    if (!userId || !loan) continue;
    rows.push({
      userId,
      kind: "oferta",
      title: "Nova oferta de investimento",
      description: `Oferta de até R$ ${formatCentsBRL(offer.maxAmountCents)} no contrato ${loan.contractId} a ${(offer.ratePct / 100).toFixed(2).replace(".", ",")}%.`,
      route: "/(tabs)/ofertas",
      readAt: null,
      createdAt: offer.sentAt,
    });
  }

  // Movimentações reais da carteira (últimas mais relevantes)
  const txs = await db.select().from(walletTransactionsTable);
  for (const tx of txs) {
    const userId = walletUserById.get(tx.walletId);
    if (!userId) continue;
    if (tx.type === "deposit") {
      rows.push({
        userId,
        kind: "deposito",
        title: "Depósito recebido",
        description: `R$ ${formatCentsBRL(tx.amountCents)} foram creditados no seu saldo.`,
        route: "/conta",
        readAt: tx.createdAt,
        createdAt: tx.createdAt,
      });
    } else if (tx.type === "withdrawal") {
      rows.push({
        userId,
        kind: "transferencia",
        title: "Saque realizado",
        description: `R$ ${formatCentsBRL(tx.amountCents)} enviados${tx.pixKey ? ` para ${tx.pixKey}` : ""} via Pix.`,
        route: "/conta",
        readAt: tx.createdAt,
        createdAt: tx.createdAt,
      });
    }
  }

  // Garante ao menos uma notificação de conta para usuários que ainda não tenham eventos
  const usersWithRows = new Set(rows.map((r) => r.userId));
  for (const user of users) {
    if (!usersWithRows.has(user.id)) {
      rows.push({
        userId: user.id,
        kind: "conta",
        title: "Conta ativa na Notha",
        description: "Seu perfil está pronto para solicitar crédito ou acompanhar investimentos.",
        route: "/(tabs)",
        readAt: null,
        createdAt: user.createdAt,
      });
    }
  }

  if (rows.length > 0) {
    await db.insert(notificationsTable).values(rows).onConflictDoNothing();
  }

  return rows.length > 0;
}
