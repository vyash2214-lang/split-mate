package com.splitmate.api;

import com.splitmate.api.Dtos.*;
import com.splitmate.auth.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ApiController {
  private final AuthService auth;
  private final SplitService split;

  public ApiController(AuthService auth, SplitService split) { this.auth = auth; this.split = split; }

  @GetMapping("/health")
  public Map<String, String> health() { return Map.of("status", "ok"); }

  // ----- accounts -----
  @PostMapping("/auth/register") @ResponseStatus(HttpStatus.CREATED)
  public AuthResponse register(@RequestBody RegisterRequest body) { return auth.register(body); }

  @PostMapping("/auth/login")
  public AuthResponse login(@RequestBody LoginRequest body) { return auth.login(body); }

  @PostMapping("/auth/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
  public void logout(@RequestHeader(value = "Authorization", required = false) String header) { auth.logout(header); }

  @GetMapping("/me")
  public UserDto me(@RequestHeader(value = "Authorization", required = false) String header) { return auth.authenticate(header); }

  @org.springframework.web.bind.annotation.PatchMapping("/me")
  public UserDto updateProfile(@RequestHeader(value = "Authorization", required = false) String header, @RequestBody ProfileUpdateRequest body) { return auth.updateProfile(auth.authenticate(header), body); }

  @PostMapping("/me/password") @ResponseStatus(HttpStatus.NO_CONTENT)
  public void changePassword(@RequestHeader(value = "Authorization", required = false) String header, @RequestBody ChangePasswordRequest body) { auth.changePassword(auth.authenticate(header), body); }

  // ----- everything the dashboard needs in one call -----
  @GetMapping("/overview")
  public OverviewDto overview(@RequestHeader(value = "Authorization", required = false) String header) { return split.overview(auth.authenticate(header)); }

  // ----- groups -----
  @PostMapping("/groups") @ResponseStatus(HttpStatus.CREATED)
  public GroupDto createGroup(@RequestHeader(value = "Authorization", required = false) String header, @RequestBody GroupRequest body) { return split.createGroup(auth.authenticate(header), body); }

  @PostMapping("/groups/{id}/members") @ResponseStatus(HttpStatus.CREATED)
  public GroupDto addMember(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("id") long id, @RequestBody MemberRequest body) { return split.addMember(auth.authenticate(header), id, body); }

  @GetMapping("/groups/{id}/balances")
  public BalancesDto balances(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("id") long id) { return split.balances(auth.authenticate(header), id); }

  @PostMapping("/groups/{id}/invitations")
  public InvitationDto createInvitation(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("id") long id) { return split.createInvitation(auth.authenticate(header), id); }

  @GetMapping("/invitations/{token}")
  public InvitationPreviewDto previewInvitation(@PathVariable("token") String token) { return split.previewInvitation(token); }

  @PostMapping("/invitations/{token}/accept")
  public GroupDto acceptInvitation(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("token") String token) { return split.acceptInvitation(auth.authenticate(header), token); }

  // ----- expenses -----
  @PostMapping("/groups/{id}/expenses") @ResponseStatus(HttpStatus.CREATED)
  public ExpenseDto addExpense(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("id") long id, @RequestBody ExpenseRequest body) { return split.addExpense(auth.authenticate(header), id, body); }

  @DeleteMapping("/expenses/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deleteExpense(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("id") long id) { split.deleteExpense(auth.authenticate(header), id); }

  // ----- settlements -----
  @PostMapping("/groups/{id}/settlements") @ResponseStatus(HttpStatus.CREATED)
  public SettlementDto addSettlement(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("id") long id, @RequestBody SettlementRequest body) { return split.addSettlement(auth.authenticate(header), id, body); }

  @DeleteMapping("/settlements/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deleteSettlement(@RequestHeader(value = "Authorization", required = false) String header, @PathVariable("id") long id) { split.deleteSettlement(auth.authenticate(header), id); }
}
