package com.splitmate;

import java.util.TimeZone;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class SplitMateApplication {
  public static void main(String[] args) {
    // Timestamps are stored and exchanged in UTC; keep the JVM consistent with the JDBC URL (serverTimezone=UTC).
    TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
    SpringApplication.run(SplitMateApplication.class, args);
  }
}
