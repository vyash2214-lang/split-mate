package com.splitmate.finance;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ShareSplitterTest {
  private static BigDecimal d(String v) { return new BigDecimal(v); }

  @Test void givesLeftoverCentsToTheLowestIdsFirst() {
    var shares = ShareSplitter.splitEqually(d("100.00"), List.of(30L, 10L, 20L));
    assertEquals(d("33.34"), shares.get(10L));
    assertEquals(d("33.33"), shares.get(20L));
    assertEquals(d("33.33"), shares.get(30L));
  }

  @Test void sharesAlwaysAddUpToTheAmount() {
    for (String amount : new String[] { "0.01", "0.02", "10.00", "99999999.99", "123.45" }) {
      var shares = ShareSplitter.splitEqually(d(amount), List.of(1L, 2L, 3L, 4L, 5L, 6L, 7L));
      assertEquals(0, d(amount).compareTo(shares.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add)), amount);
    }
  }

  @Test void rejectsBadInput() {
    assertThrows(IllegalArgumentException.class, () -> ShareSplitter.splitEqually(d("10.005"), List.of(1L)));
    assertThrows(IllegalArgumentException.class, () -> ShareSplitter.splitEqually(d("0.00"), List.of(1L)));
    assertThrows(IllegalArgumentException.class, () -> ShareSplitter.splitEqually(d("10.00"), List.of()));
    assertThrows(IllegalArgumentException.class, () -> ShareSplitter.splitEqually(d("10.00"), List.of(1L, 1L)));
  }
}
