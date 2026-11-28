package com.splitmate.finance;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

class BalanceCalculatorTest {
  private static BigDecimal d(String v) { return new BigDecimal(v); }

  @Test void calculatesBalancesForEqualExpense() {
    var shares = Map.of("Alice", d("10.00"), "Bob", d("10.00"), "Charlie", d("10.00"));
    var ledger = new BalanceCalculator.ExpenseLedger("INR", "Alice", d("30.00"), shares);
    var actual = new BalanceCalculator().calculate(List.of(ledger), "INR");
    assertEquals(d("20.00"), actual.get("Alice"));
    assertEquals(d("-10.00"), actual.get("Bob"));
    assertEquals(d("-10.00"), actual.get("Charlie"));
  }

  @Test void ignoresOtherCurrencies() {
    var inr = new BalanceCalculator.ExpenseLedger("INR", "Alice", d("10.00"), Map.of("Bob", d("10.00")));
    var usd = new BalanceCalculator.ExpenseLedger("USD", "Bob", d("4.00"), Map.of("Alice", d("4.00")));
    var actual = new BalanceCalculator().calculate(List.of(inr, usd), "INR");
    assertEquals(Map.of("Alice", d("10.00"), "Bob", d("-10.00")), actual);
  }

  @Test void payerWhoAlsoSharesNetsOnlyOtherPeoplesShares() {
    var ledger = new BalanceCalculator.ExpenseLedger("INR", "Alice", d("100.00"), Map.of("Alice", d("33.34"), "Bob", d("33.33"), "Charlie", d("33.33")));
    var actual = new BalanceCalculator().calculate(List.of(ledger), "INR");
    assertEquals(d("66.66"), actual.get("Alice"));
    assertEquals(d("-33.33"), actual.get("Bob"));
  }

  @Test void rejectsSharesThatDoNotAddUp() {
    var ledger = new BalanceCalculator.ExpenseLedger("INR", "Alice", d("30.00"), Map.of("Bob", d("10.00")));
    assertThrows(IllegalArgumentException.class, () -> new BalanceCalculator().calculate(List.of(ledger), "INR"));
  }

  @Test void rejectsMoreThanTwoDecimalPlacesWithAClearError() {
    var ledger = new BalanceCalculator.ExpenseLedger("INR", "Alice", d("10.005"), Map.of("Bob", d("10.005")));
    var ex = assertThrows(IllegalArgumentException.class, () -> new BalanceCalculator().calculate(List.of(ledger), "INR"));
    assertTrue(ex.getMessage().contains("2 decimal places"));
  }
}
