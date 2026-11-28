package com.splitmate.api;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
  private final String[] origins;

  public WebConfig(@Value("${app.cors.allowed-origins}") String[] origins) { this.origins = origins; }

  @Override
  public void addCorsMappings(CorsRegistry registry) {
    // Patterns (not exact origins) so the app also works when opened by LAN address, e.g. http://192.168.1.20:3000.
    registry.addMapping("/api/**").allowedOriginPatterns(origins).allowedMethods("GET", "POST", "DELETE", "OPTIONS").allowedHeaders("Authorization", "Content-Type");
  }

  @Bean
  public BCryptPasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }
}
