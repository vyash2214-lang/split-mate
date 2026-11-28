package com.splitmate.finance;

import java.math.BigDecimal;
import java.util.*;

/** Greedy creditor/debtor matching. For this supported model it always produces a valid plan
 * with at most creditors + debtors - 1 transfers; global minimum transfer count is not promised. */
public final class SettlementOptimizer {
  public record Transfer(String from, String to, BigDecimal amount) {}
  public List<Transfer> optimize(Map<String, BigDecimal> balances) {
    TreeMap<String, BigDecimal> debtors = new TreeMap<>(), creditors = new TreeMap<>();
    balances.forEach((person, balance) -> {
      if (balance.signum() < 0) debtors.put(person, balance.abs());
      else if (balance.signum() > 0) creditors.put(person, balance);
    });
    BigDecimal net = BigDecimal.ZERO;
    for (BigDecimal balance : balances.values()) { BalanceCalculator.requireMoney(balance, "Balance"); net = net.add(balance); }
    if (net.signum() != 0) throw new IllegalArgumentException("Balances must reconcile to exactly zero per currency");
    List<Transfer> result = new ArrayList<>();
    Iterator<Map.Entry<String,BigDecimal>> d = debtors.entrySet().iterator(), c = creditors.entrySet().iterator();
    Map.Entry<String,BigDecimal> debtor = d.hasNext()?d.next():null, creditor = c.hasNext()?c.next():null;
    while(debtor!=null && creditor!=null){
      BigDecimal amount=debtor.getValue().min(creditor.getValue()).setScale(2, java.math.RoundingMode.UNNECESSARY);
      if(amount.signum()>0) result.add(new Transfer(debtor.getKey(),creditor.getKey(),amount));
      debtor.setValue(debtor.getValue().subtract(amount)); creditor.setValue(creditor.getValue().subtract(amount));
      if(debtor.getValue().signum()==0) debtor=d.hasNext()?d.next():null;
      if(creditor.getValue().signum()==0) creditor=c.hasNext()?c.next():null;
    }
    if(debtor!=null || creditor!=null) throw new IllegalArgumentException("Balances do not reconcile");
    return List.copyOf(result);
  }
}
