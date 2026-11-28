package com.splitmate.api;

import java.util.List;
import java.util.Map;

/** JSON shapes of the REST API. Money is always a decimal string such as "120.50". */
public final class Dtos {
  private Dtos() {}
  public record UserDto(long id, String name, String email, String phone) {}
  public record AuthResponse(String token, UserDto user) {}
  public record RegisterRequest(String name, String email, String password) {}
  public record LoginRequest(String email, String password) {}
  public record ProfileUpdateRequest(String name, String email, String phone) {}
  public record ChangePasswordRequest(String currentPassword, String newPassword) {}
  public record GroupRequest(String name, String kind) {}
  public record MemberRequest(String email) {}
  public record GroupDto(long id, String name, String kind, List<UserDto> members) {}
  public record InvitationDto(long groupId, String groupName, String token, String expiresAt) {}
  public record InvitationPreviewDto(long groupId, String groupName, String expiresAt) {}
  public record ExpenseRequest(String title, String category, String amount, Long payerId, List<Long> participantIds) {}
  public record ExpenseDto(long id, long groupId, String title, String category, String amount, long payerId, String createdAt, Map<Long, String> shares) {}
  public record SettlementRequest(Long fromId, Long toId, String amount) {}
  public record SettlementDto(long id, long groupId, long fromId, long toId, String amount, String createdAt) {}
  public record TransferDto(long fromId, long toId, String amount) {}
  public record BalancesDto(Map<Long, String> balances, List<TransferDto> transfers) {}
  public record OverviewDto(List<GroupDto> groups, List<ExpenseDto> expenses, List<SettlementDto> settlements) {}
}
