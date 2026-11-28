package com.splitmate;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import javax.sql.DataSource;
import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DatabaseConfig {
  @Bean
  DataSource dataSource() {
    String configured = env("DB_URL");
    if (configured == null || configured.isBlank()) configured = env("DATABASE_URL");
    if (configured == null || configured.isBlank()) {
      return builder("jdbc:mysql://localhost:3306/splitmate?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC", envOr("DB_USER", "splitmate"), envOr("DB_PASSWORD", "splitmate_dev"));
    }
    if (configured.startsWith("jdbc:")) return builder(configured, envOr("DB_USER", ""), envOr("DB_PASSWORD", ""));

    int queryStart = configured.indexOf('?');
    String authorityAndPath = queryStart >= 0 ? configured.substring(0, queryStart) : configured;
    URI uri = URI.create(authorityAndPath);
    String user = env("DB_USER");
    String password = env("DB_PASSWORD");
    if ((user == null || password == null) && uri.getRawUserInfo() != null) {
      String[] credentials = uri.getRawUserInfo().split(":", 2);
      user = decode(credentials[0]);
      password = credentials.length > 1 ? decode(credentials[1]) : "";
    }
    String host = uri.getHost();
    int port = uri.getPort() > 0 ? uri.getPort() : 3306;
    String path = uri.getRawPath() == null || uri.getRawPath().isBlank() ? "/splitmate" : uri.getRawPath();
    String jdbcUrl = "jdbc:mysql://" + host + ":" + port + path + "?sslMode=REQUIRED&serverTimezone=UTC";
    return builder(jdbcUrl, user == null ? "" : user, password == null ? "" : password);
  }

  private static DataSource builder(String url, String user, String password) {
    return DataSourceBuilder.create().url(url).username(user).password(password).build();
  }

  private static String env(String key) { return System.getenv(key); }
  private static String envOr(String key, String fallback) { String value = env(key); return value == null || value.isBlank() ? fallback : value; }
  private static String decode(String value) { return URLDecoder.decode(value.replace("+", "%2B"), StandardCharsets.UTF_8); }
}
