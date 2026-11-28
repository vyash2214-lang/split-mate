package com.splitmate.api;

import com.splitmate.api.Dtos.*;
import com.splitmate.finance.BalanceCalculator;
import com.splitmate.finance.BalanceCalculator.ExpenseLedger;
import com.splitmate.finance.SettlementOptimizer;
import com.splitmate.finance.ShareSplitter;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Groups, expenses, settlements and balances. Every operation checks that the caller belongs to the group. */
@Service
public class SplitService {
  static final Set<String> CATEGORIES = Set.of("Food & drink", "Transport", "Stay", "Groceries", "Activities", "Other");
  static final Set<String> KINDS = Set.of("Travel", "Home", "Other");
  private static final BigDecimal MAX_AMOUNT = new BigDecimal("99999999.99");
  private static final int INVITATION_DAYS = 7;
  private final JdbcClient jdbc;
  private final SecureRandom random = new SecureRandom();

  public SplitService(JdbcClient jdbc) { this.jdbc = jdbc; }

  // ---------- reading ----------

  public OverviewDto overview(UserDto me) {
    List<Long> ids = groupIds(me.id());
    if (ids.isEmpty()) return new OverviewDto(List.of(), List.of(), List.of());
    return new OverviewDto(groups(ids), expenses(ids), settlements(ids));
  }

  public BalancesDto balances(UserDto me, long groupId) {
    String currency = requireMember(me, groupId);
    List<ExpenseLedger> ledgers = new ArrayList<>();
    for (ExpenseDto e : expenses(List.of(groupId))) {
      Map<String, BigDecimal> shares = new LinkedHashMap<>();
      e.shares().forEach((user, share) -> shares.put(String.valueOf(user), new BigDecimal(share)));
      ledgers.add(new ExpenseLedger(currency, String.valueOf(e.payerId()), new BigDecimal(e.amount()), shares));
    }
    for (SettlementDto s : settlements(List.of(groupId))) // a payment moves money from the payer to the receiver
      ledgers.add(new ExpenseLedger(currency, String.valueOf(s.fromId()), new BigDecimal(s.amount()), Map.of(String.valueOf(s.toId()), new BigDecimal(s.amount()))));
    Map<String, BigDecimal> raw = new HashMap<>(new BalanceCalculator().calculate(ledgers, currency));
    for (UserDto member : members(List.of(groupId)).getOrDefault(groupId, List.of())) raw.putIfAbsent(String.valueOf(member.id()), new BigDecimal("0.00"));
    Map<Long, String> balances = new LinkedHashMap<>();
    raw.entrySet().stream().sorted(Map.Entry.comparingByKey()).forEach(en -> balances.put(Long.valueOf(en.getKey()), en.getValue().toPlainString()));
    List<TransferDto> transfers = new SettlementOptimizer().optimize(raw).stream()
        .map(t -> new TransferDto(Long.parseLong(t.from()), Long.parseLong(t.to()), t.amount().toPlainString())).toList();
    return new BalancesDto(balances, transfers);
  }

  @Transactional
  public InvitationDto createInvitation(UserDto me, long groupId) {
    requireMember(me, groupId);
    String groupName = jdbc.sql("SELECT name FROM expense_group WHERE id = ? AND archived = FALSE").param(groupId)
        .query(String.class).optional().orElseThrow(() -> ApiException.notFound("Group not found"));
    String token = randomToken();
    String hash = sha256Required(token);
    jdbc.sql("INSERT INTO group_invitation (group_id, token_hash, expires_at, created_by) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL " + INVITATION_DAYS + " DAY), ?)")
        .param(groupId).param(hash).param(me.id()).update();
    String expiresAt = jdbc.sql("SELECT expires_at FROM group_invitation WHERE token_hash = ?").param(hash)
        .query((rs, n) -> rs.getTimestamp(1).toInstant().toString()).single();
    return new InvitationDto(groupId, groupName, token, expiresAt);
  }

  public InvitationPreviewDto previewInvitation(String token) {
    String hash = sha256Required(token);
    return jdbc.sql("SELECT i.group_id, g.name, i.expires_at FROM group_invitation i JOIN expense_group g ON g.id = i.group_id WHERE i.token_hash = ? AND i.expires_at > NOW() AND i.accepted_by IS NULL AND g.archived = FALSE")
        .param(hash).query((rs, n) -> new InvitationPreviewDto(rs.getLong(1), rs.getString(2), rs.getTimestamp(3).toInstant().toString())).optional()
        .orElseThrow(() -> ApiException.notFound("This invitation is invalid or has expired"));
  }

  @Transactional
  public GroupDto acceptInvitation(UserDto me, String token) {
    String hash = sha256Required(token);
    var invitation = jdbc.sql("SELECT i.group_id FROM group_invitation i JOIN expense_group g ON g.id = i.group_id WHERE i.token_hash = ? AND i.expires_at > NOW() AND i.accepted_by IS NULL AND g.archived = FALSE FOR UPDATE")
        .param(hash).query(Long.class).optional().orElseThrow(() -> ApiException.notFound("This invitation is invalid or has expired"));
    int already = jdbc.sql("SELECT COUNT(*) FROM group_member WHERE group_id = ? AND user_id = ?").param(invitation).param(me.id()).query(Integer.class).single();
    if (already == 0) jdbc.sql("INSERT INTO group_member (group_id, user_id, role) VALUES (?, ?, 'MEMBER')").param(invitation).param(me.id()).update();
    jdbc.sql("UPDATE group_invitation SET accepted_by = ? WHERE token_hash = ? AND accepted_by IS NULL").param(me.id()).param(hash).update();
    return groups(List.of(invitation)).get(0);
  }

  // ---------- groups ----------

  @Transactional
  public GroupDto createGroup(UserDto me, GroupRequest r) {
    if (r == null) throw ApiException.badRequest("Missing request body");
    String name = r.name() == null ? "" : r.name().trim();
    String kind = r.kind() == null || r.kind().isBlank() ? "Other" : r.kind();
    if (name.isEmpty() || name.length() > 120) throw ApiException.badRequest("Enter a group name (up to 120 characters)");
    if (!KINDS.contains(kind)) throw ApiException.badRequest("Group type must be Travel, Home or Other");
    KeyHolder keys = new GeneratedKeyHolder();
    jdbc.sql("INSERT INTO expense_group (name, category, currency, created_by) VALUES (?, ?, 'INR', ?)").param(name).param(kind).param(me.id()).update(keys);
    long groupId = keys.getKey().longValue();
    jdbc.sql("INSERT INTO group_member (group_id, user_id, role) VALUES (?, ?, 'OWNER')").param(groupId).param(me.id()).update();
    return groups(List.of(groupId)).get(0);
  }

  @Transactional
  public GroupDto addMember(UserDto me, long groupId, MemberRequest r) {
    requireMember(me, groupId);
    String email = r == null || r.email() == null ? "" : r.email().trim().toLowerCase();
    Long userId = jdbc.sql("SELECT id FROM app_user WHERE email = ?").param(email).query((rs, n) -> rs.getLong(1)).optional()
        .orElseThrow(() -> ApiException.notFound("No SplitMate account uses that email yet. Ask them to sign up first."));
    int already = jdbc.sql("SELECT COUNT(*) FROM group_member WHERE group_id = ? AND user_id = ?").param(groupId).param(userId).query(Integer.class).single();
    if (already > 0) throw ApiException.conflict("That person is already in this group");
    jdbc.sql("INSERT INTO group_member (group_id, user_id) VALUES (?, ?)").param(groupId).param(userId).update();
    return groups(List.of(groupId)).get(0);
  }

  // ---------- expenses ----------

  @Transactional
  public ExpenseDto addExpense(UserDto me, long groupId, ExpenseRequest r) {
    String currency = requireMember(me, groupId);
    if (r == null) throw ApiException.badRequest("Missing request body");
    String title = r.title() == null ? "" : r.title().trim();
    if (title.isEmpty() || title.length() > 160) throw ApiException.badRequest("Enter an expense name (up to 160 characters)");
    String category = r.category() == null ? "Other" : r.category();
    if (!CATEGORIES.contains(category)) throw ApiException.badRequest("Unknown category");
    BigDecimal amount = money(r.amount());
    if (r.payerId() == null) throw ApiException.badRequest("Choose who paid");
    List<Long> participants = r.participantIds() == null ? List.of() : r.participantIds();
    Set<Long> memberIds = memberIds(groupId);
    if (!memberIds.contains(r.payerId())) throw ApiException.badRequest("The payer must be a member of the group");
    if (!memberIds.containsAll(participants)) throw ApiException.badRequest("Everyone in the split must be a member of the group");
    Map<Long, BigDecimal> shares = ShareSplitter.splitEqually(amount, participants);
    Map<String, BigDecimal> byUser = new LinkedHashMap<>();
    shares.forEach((user, share) -> byUser.put(String.valueOf(user), share));
    new BalanceCalculator().calculate(List.of(new ExpenseLedger(currency, String.valueOf(r.payerId()), amount, byUser)), currency); // shares must add up exactly
    KeyHolder keys = new GeneratedKeyHolder();
    jdbc.sql("INSERT INTO expense (group_id, title, amount, currency, category, paid_by, split_method, expense_date) VALUES (?, ?, ?, ?, ?, ?, 'EQUAL', CURRENT_DATE)")
        .param(groupId).param(title).param(amount).param(currency).param(category).param(r.payerId()).update(keys);
    long expenseId = keys.getKey().longValue();
    for (Map.Entry<Long, BigDecimal> share : shares.entrySet())
      jdbc.sql("INSERT INTO expense_participant (expense_id, user_id, share) VALUES (?, ?, ?)").param(expenseId).param(share.getKey()).param(share.getValue()).update();
    return expenses(List.of(groupId)).stream().filter(e -> e.id() == expenseId).findFirst().orElseThrow();
  }

  @Transactional
  public void deleteExpense(UserDto me, long expenseId) {
    long groupId = jdbc.sql("SELECT group_id FROM expense WHERE id = ?").param(expenseId).query((rs, n) -> rs.getLong(1)).optional()
        .orElseThrow(() -> ApiException.notFound("Expense not found"));
    requireMember(me, groupId);
    jdbc.sql("DELETE FROM expense WHERE id = ?").param(expenseId).update();
  }

  // ---------- settlements ----------

  @Transactional
  public SettlementDto addSettlement(UserDto me, long groupId, SettlementRequest r) {
    String currency = requireMember(me, groupId);
    if (r == null || r.fromId() == null || r.toId() == null) throw ApiException.badRequest("Choose who pays whom");
    if (r.fromId().equals(r.toId())) throw ApiException.badRequest("A person cannot pay themselves");
    BigDecimal amount = money(r.amount());
    Set<Long> memberIds = memberIds(groupId);
    if (!memberIds.contains(r.fromId()) || !memberIds.contains(r.toId())) throw ApiException.badRequest("Both people must be members of the group");
    KeyHolder keys = new GeneratedKeyHolder();
    jdbc.sql("INSERT INTO settlement (group_id, payer_id, receiver_id, amount, currency, status, created_by, occurred_at) VALUES (?, ?, ?, ?, ?, 'COMPLETED', ?, CURRENT_TIMESTAMP)")
        .param(groupId).param(r.fromId()).param(r.toId()).param(amount).param(currency).param(me.id()).update(keys);
    long id = keys.getKey().longValue();
    return settlements(List.of(groupId)).stream().filter(s -> s.id() == id).findFirst().orElseThrow();
  }

  @Transactional
  public void deleteSettlement(UserDto me, long settlementId) {
    long groupId = jdbc.sql("SELECT group_id FROM settlement WHERE id = ?").param(settlementId).query((rs, n) -> rs.getLong(1)).optional()
        .orElseThrow(() -> ApiException.notFound("Payment not found"));
    requireMember(me, groupId);
    jdbc.sql("DELETE FROM settlement WHERE id = ?").param(settlementId).update();
  }

  // ---------- helpers ----------

  /** Returns the group's currency if the user belongs to it; otherwise 404 so group ids cannot be probed. */
  private String requireMember(UserDto me, long groupId) {
    return jdbc.sql("SELECT g.currency FROM expense_group g JOIN group_member m ON m.group_id = g.id WHERE g.id = ? AND m.user_id = ? AND g.archived = FALSE")
        .param(groupId).param(me.id()).query((rs, n) -> rs.getString(1)).optional().orElseThrow(() -> ApiException.notFound("Group not found"));
  }

  private BigDecimal money(String text) {
    BigDecimal amount;
    try { amount = new BigDecimal(text == null ? "" : text.trim()); } catch (NumberFormatException e) { throw ApiException.badRequest("Enter a valid amount"); }
    if (amount.signum() <= 0) throw ApiException.badRequest("Amount must be greater than zero");
    if (amount.stripTrailingZeros().scale() > 2) throw ApiException.badRequest("Amount can have at most 2 decimal places");
    if (amount.compareTo(MAX_AMOUNT) > 0) throw ApiException.badRequest("Amount is too large");
    return amount.setScale(2);
  }

  private List<Long> groupIds(long userId) {
    return jdbc.sql("SELECT g.id FROM expense_group g JOIN group_member m ON m.group_id = g.id WHERE m.user_id = ? AND g.archived = FALSE ORDER BY g.id").param(userId).query((rs, n) -> rs.getLong(1)).list();
  }

  private Set<Long> memberIds(long groupId) {
    return Set.copyOf(jdbc.sql("SELECT user_id FROM group_member WHERE group_id = ?").param(groupId).query((rs, n) -> rs.getLong(1)).list());
  }

  private static String marks(int n) { return String.join(",", java.util.Collections.nCopies(n, "?")); }

  private Map<Long, List<UserDto>> members(List<Long> groupIds) {
    Map<Long, List<UserDto>> result = new HashMap<>();
    jdbc.sql("SELECT m.group_id, u.id, u.full_name, u.email, u.phone FROM group_member m JOIN app_user u ON u.id = m.user_id WHERE m.group_id IN (" + marks(groupIds.size()) + ") ORDER BY m.id")
        .params(groupIds).query((rs, n) -> { result.computeIfAbsent(rs.getLong(1), k -> new ArrayList<>()).add(new UserDto(rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5))); return null; }).list();
    return result;
  }

  private String randomToken() {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  private static String sha256Required(String token) {
    if (token == null || token.isBlank() || token.length() > 200) throw ApiException.notFound("This invitation is invalid or has expired");
    try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
    catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
  }

  private List<GroupDto> groups(List<Long> ids) {
    Map<Long, List<UserDto>> members = members(ids);
    return jdbc.sql("SELECT id, name, category FROM expense_group WHERE id IN (" + marks(ids.size()) + ") ORDER BY id").params(ids)
        .query((rs, n) -> new GroupDto(rs.getLong(1), rs.getString(2), rs.getString(3), members.getOrDefault(rs.getLong(1), List.of()))).list();
  }

  private List<ExpenseDto> expenses(List<Long> ids) {
    Map<Long, Map<Long, String>> shares = new HashMap<>();
    jdbc.sql("SELECT p.expense_id, p.user_id, p.share FROM expense_participant p JOIN expense e ON e.id = p.expense_id WHERE e.group_id IN (" + marks(ids.size()) + ") ORDER BY p.user_id")
        .params(ids).query((rs, n) -> { shares.computeIfAbsent(rs.getLong(1), k -> new LinkedHashMap<>()).put(rs.getLong(2), rs.getBigDecimal(3).toPlainString()); return null; }).list();
    return jdbc.sql("SELECT id, group_id, title, category, amount, paid_by, created_at FROM expense WHERE group_id IN (" + marks(ids.size()) + ") ORDER BY created_at DESC, id DESC").params(ids)
        .query((rs, n) -> new ExpenseDto(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getBigDecimal(5).toPlainString(), rs.getLong(6),
            rs.getTimestamp(7).toInstant().toString(), shares.getOrDefault(rs.getLong(1), Map.of()))).list();
  }

  private List<SettlementDto> settlements(List<Long> ids) {
    return jdbc.sql("SELECT id, group_id, payer_id, receiver_id, amount, created_at FROM settlement WHERE group_id IN (" + marks(ids.size()) + ") ORDER BY created_at DESC, id DESC").params(ids)
        .query((rs, n) -> new SettlementDto(rs.getLong(1), rs.getLong(2), rs.getLong(3), rs.getLong(4), rs.getBigDecimal(5).toPlainString(), rs.getTimestamp(6).toInstant().toString())).list();
  }
}
