package com.splitmate.finance;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/** Splits an amount equally in whole cents. Leftover cents go to the lowest ids first, so no cent is ever lost. */
public final class ShareSplitter {
  private ShareSplitter() {}

  public static Map<Long, BigDecimal> splitEqually(BigDecimal amount, List<Long> userIds) {
    BalanceCalculator.requireMoney(amount, "Expense amount");
    if (amount.signum() <= 0) throw new IllegalArgumentException("Expense amount must be greater than zero");
    TreeSet<Long> ordered = new TreeSet<>(userIds);
    if (ordered.isEmpty()) throw new IllegalArgumentException("Choose at least one person to split with");
    if (ordered.size() != userIds.size()) throw new IllegalArgumentException("The same person was chosen more than once");
    long cents = amount.movePointRight(2).longValueExact();
    long base = cents / ordered.size();
    long extra = cents - base * ordered.size();
    Map<Long, BigDecimal> shares = new LinkedHashMap<>();
    int index = 0;
    for (Long id : ordered) shares.put(id, BigDecimal.valueOf(base + (index++ < extra ? 1 : 0), 2));
    return shares;
  }
}
