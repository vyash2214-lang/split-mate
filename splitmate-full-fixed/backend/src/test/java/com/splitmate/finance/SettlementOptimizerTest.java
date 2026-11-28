package com.splitmate.finance;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

class SettlementOptimizerTest {
  private static BigDecimal d(String v) { return new BigDecimal(v); }

  @Test void matchesDebtorsToCreditorsWithoutFloatMoney() {
    var result = new SettlementOptimizer().optimize(Map.of("Alice", d("1000.00"), "Bob", d("-600.00"), "Charlie", d("-400.00")));
    assertEquals(2, result.size());
    assertEquals(d("600.00"), result.get(0).amount());
    assertEquals("Alice", result.get(0).to());
    assertEquals(d("400.00"), result.get(1).amount());
  }

  @Test void rejectsUnbalancedInput() {
    assertThrows(IllegalArgumentException.class, () -> new SettlementOptimizer().optimize(Map.of("Alice", d("10.00"), "Bob", d("-9.00"))));
  }

  @Test void rejectsEvenAOneCentImbalanceConsistently() {
    var ex = assertThrows(IllegalArgumentException.class, () -> new SettlementOptimizer().optimize(Map.of("A", d("10.01"), "B", d("-10.00"))));
    assertTrue(ex.getMessage().contains("exactly zero"));
  }

  @Test void clearsEveryBalanceUsingAtMostCreditorsPlusDebtorsMinusOneTransfers() {
    var balances = Map.of("A", d("70.00"), "B", d("30.00"), "C", d("-45.50"), "D", d("-54.50"));
    var plan = new SettlementOptimizer().optimize(balances);
    assertTrue(plan.size() <= 3);
    var net = new java.util.HashMap<String, BigDecimal>();
    plan.forEach(t -> { net.merge(t.from(), t.amount().negate(), BigDecimal::add); net.merge(t.to(), t.amount(), BigDecimal::add); });
    balances.forEach((person, balance) -> assertEquals(0, balance.add(net.get(person).negate()).signum(), person));
  }

  @Test void emptyAndAllZeroBalancesNeedNoTransfers() {
    assertTrue(new SettlementOptimizer().optimize(Map.of()).isEmpty());
    assertTrue(new SettlementOptimizer().optimize(Map.of("A", d("0.00"))).isEmpty());
  }
}
