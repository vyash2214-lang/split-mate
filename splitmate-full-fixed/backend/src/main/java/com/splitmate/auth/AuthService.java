package com.splitmate.auth;

import com.splitmate.api.ApiException;
import com.splitmate.api.Dtos.AuthResponse;
import com.splitmate.api.Dtos.ChangePasswordRequest;
import com.splitmate.api.Dtos.LoginRequest;
import com.splitmate.api.Dtos.ProfileUpdateRequest;
import com.splitmate.api.Dtos.RegisterRequest;
import com.splitmate.api.Dtos.UserDto;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.regex.Pattern;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Accounts with BCrypt passwords and revocable bearer tokens (only a SHA-256 hash of each token is stored). */
@Service
public class AuthService {
  private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
  private static final int TOKEN_DAYS = 30;
  private final JdbcClient jdbc;
  private final BCryptPasswordEncoder encoder;
  private final SecureRandom random = new SecureRandom();

  public AuthService(JdbcClient jdbc, BCryptPasswordEncoder encoder) { this.jdbc = jdbc; this.encoder = encoder; }

  @Transactional
  public AuthResponse register(RegisterRequest r) {
    if (r == null) throw ApiException.badRequest("Missing request body");
    String name = r.name() == null ? "" : r.name().trim();
    String email = normalizeEmail(r.email());
    if (name.isEmpty() || name.length() > 120) throw ApiException.badRequest("Enter your name (up to 120 characters)");
    if (!EMAIL.matcher(email).matches() || email.length() > 255) throw ApiException.badRequest("Enter a valid email address");
    String password = r.password() == null ? "" : r.password();
    if (password.length() < 8) throw ApiException.badRequest("Password must be at least 8 characters");
    if (password.getBytes(StandardCharsets.UTF_8).length > 72) throw ApiException.badRequest("Password must be at most 72 bytes");
    long id;
    try {
      KeyHolder keys = new GeneratedKeyHolder();
      jdbc.sql("INSERT INTO app_user (full_name, email, password_hash) VALUES (?, ?, ?)").param(name).param(email).param(encoder.encode(password)).update(keys);
      id = keys.getKey().longValue();
    } catch (DuplicateKeyException e) {
      throw ApiException.conflict("An account with this email already exists");
    }
    UserDto user = new UserDto(id, name, email, null);
    return new AuthResponse(issueToken(id), user);
  }

  @Transactional
  public AuthResponse login(LoginRequest r) {
    if (r == null || r.email() == null || r.password() == null) throw ApiException.badRequest("Enter your email and password");
    var row = jdbc.sql("SELECT id, full_name, email, phone, password_hash FROM app_user WHERE email = ?").param(normalizeEmail(r.email()))
        .query((rs, n) -> new Object[] { rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5) }).optional();
    if (row.isEmpty() || !encoder.matches(r.password(), (String) row.get()[4])) throw ApiException.unauthorized("Invalid email or password");
    Object[] u = row.get();
    jdbc.sql("DELETE FROM auth_token WHERE expires_at < NOW()").update();
    return new AuthResponse(issueToken((Long) u[0]), new UserDto((Long) u[0], (String) u[1], (String) u[2], (String) u[3]));
  }

  /** Resolves "Bearer <token>" to the signed-in user, or throws 401. */
  public UserDto authenticate(String header) {
    String token = bearer(header);
    if (token == null) throw ApiException.unauthorized("Sign in required");
    return jdbc.sql("SELECT u.id, u.full_name, u.email, u.phone FROM auth_token t JOIN app_user u ON u.id = t.user_id WHERE t.token_hash = ? AND t.expires_at > NOW()")
        .param(sha256(token)).query((rs, n) -> new UserDto(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4))).optional()
        .orElseThrow(() -> ApiException.unauthorized("Your session has expired. Please sign in again."));
  }

  @Transactional
  public UserDto updateProfile(UserDto me, ProfileUpdateRequest r) {
    if (r == null) throw ApiException.badRequest("Missing request body");
    String name = r.name() == null ? "" : r.name().trim();
    String email = normalizeEmail(r.email());
    String phone = normalizePhone(r.phone());
    if (name.isEmpty() || name.length() > 120) throw ApiException.badRequest("Enter your name (up to 120 characters)");
    if (!EMAIL.matcher(email).matches() || email.length() > 255) throw ApiException.badRequest("Enter a valid email address");
    if (phone != null && phone.length() > 32) throw ApiException.badRequest("Phone number must be at most 32 characters");
    try {
      jdbc.sql("UPDATE app_user SET full_name = ?, email = ?, phone = ? WHERE id = ?").param(name).param(email).param(phone).param(me.id()).update();
    } catch (DuplicateKeyException e) {
      throw ApiException.conflict("An account with this email already exists");
    }
    return loadUser(me.id());
  }

  @Transactional
  public void changePassword(UserDto me, ChangePasswordRequest r) {
    if (r == null || r.currentPassword() == null || r.newPassword() == null) throw ApiException.badRequest("Enter your current and new password");
    String hash = jdbc.sql("SELECT password_hash FROM app_user WHERE id = ?").param(me.id()).query(String.class).single();
    if (!encoder.matches(r.currentPassword(), hash)) throw ApiException.unauthorized("Your current password is incorrect");
    validatePassword(r.newPassword());
    jdbc.sql("UPDATE app_user SET password_hash = ? WHERE id = ?").param(encoder.encode(r.newPassword())).param(me.id()).update();
  }

  private UserDto loadUser(long id) {
    return jdbc.sql("SELECT id, full_name, email, phone FROM app_user WHERE id = ?").param(id)
        .query((rs, n) -> new UserDto(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4))).single();
  }

  @Transactional
  public void logout(String header) {
    String token = bearer(header);
    if (token != null) jdbc.sql("DELETE FROM auth_token WHERE token_hash = ?").param(sha256(token)).update();
  }

  private String issueToken(long userId) {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    jdbc.sql("INSERT INTO auth_token (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL " + TOKEN_DAYS + " DAY))").param(userId).param(sha256(token)).update();
    return token;
  }

  private static String bearer(String header) {
    if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7)) return null;
    String token = header.substring(7).trim();
    return token.isEmpty() ? null : token;
  }

  private static String normalizeEmail(String email) { return email == null ? "" : email.trim().toLowerCase(); }

  private static String normalizePhone(String phone) {
    if (phone == null || phone.isBlank()) return null;
    return phone.trim();
  }

  private static void validatePassword(String password) {
    if (password.length() < 8) throw ApiException.badRequest("Password must be at least 8 characters");
    if (password.getBytes(StandardCharsets.UTF_8).length > 72) throw ApiException.badRequest("Password must be at most 72 bytes");
  }

  private static String sha256(String value) {
    try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
    catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
  }
}
