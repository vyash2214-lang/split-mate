package com.splitmate.finance;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Map;

/** Calculates paid minus allocated share. Caller must group entries by currency. */
public final class BalanceCalculator {
  public record ExpenseLedger(String currency, String payer, BigDecimal amount, Map<String, BigDecimal> shares) {}

  public Map<String, BigDecimal> calculate(Iterable<ExpenseLedger> expenses, String currency) {
    Map<String, BigDecimal> balances = new LinkedHashMap<>();
    for (ExpenseLedger expense : expenses) {
      if (!currency.equals(expense.currency())) continue;
      requireMoney(expense.amount(), "Expense amount");
      if (expense.amount().signum() < 0) throw new IllegalArgumentException("Expense amount cannot be negative");
      BigDecimal allocated = BigDecimal.ZERO;
      for (BigDecimal share : expense.shares().values()) {
        requireMoney(share, "Participant share");
        if (share.signum() < 0) throw new IllegalArgumentException("Participant share cannot be negative");
        allocated = allocated.add(share);
      }
      if (allocated.compareTo(expense.amount()) != 0) throw new IllegalArgumentException("Participant shares must equal expense total");
      balances.merge(expense.payer(), expense.amount(), BigDecimal::add);
      expense.shares().forEach((user, share) -> balances.merge(user, share.negate(), BigDecimal::add));
    }
    balances.replaceAll((user, balance) -> balance.setScale(2, RoundingMode.UNNECESSARY));
    return Map.copyOf(balances);
  }

  static void requireMoney(BigDecimal value, String label) {
    if (value == null) throw new IllegalArgumentException(label + " is required");
    if (value.stripTrailingZeros().scale() > 2) throw new IllegalArgumentException(label + " must have at most 2 decimal places");
  }
}
