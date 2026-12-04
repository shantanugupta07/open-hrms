package com.openorg.hrms.user.dto;

import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.model.User;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record UserResponse(
        UUID id,
        String email,
        String fullName,
        boolean active,
        Set<RoleName> roles,
        String avatarUrl,
        Instant lastLoginAt,
        Instant createdAt) {

    public static UserResponse from(User user) {
        Set<RoleName> roleNames = user.getRoles().stream()
                .map(r -> r.getName())
                .collect(Collectors.toUnmodifiableSet());
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.isActive(),
                roleNames,
                user.buildAvatarUrl(),
                user.getLastLoginAt(),
                user.getCreatedAt());
    }
}
