package com.openorg.hrms.user.service;

import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.user.dto.AuthResponse;
import com.openorg.hrms.user.dto.ChangePasswordRequest;
import com.openorg.hrms.user.dto.LoginRequest;
import com.openorg.hrms.user.dto.UpdateProfileRequest;
import com.openorg.hrms.user.dto.UserResponse;
import com.openorg.hrms.user.model.RefreshToken;
import com.openorg.hrms.user.model.User;
import com.openorg.hrms.user.repository.RefreshTokenRepository;
import com.openorg.hrms.user.repository.UserRepository;
import com.openorg.hrms.user.security.JwtService;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final long MAX_AVATAR_BYTES = 2L * 1024L * 1024L;
    private static final Set<String> ALLOWED_AVATAR_TYPES = Set.of("image/png", "image/jpeg", "image/webp");

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final long refreshTokenTtlDays;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${app.security.jwt.refresh-token-ttl-days:7}") long refreshTokenTtlDays) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTokenTtlDays = refreshTokenTtlDays;
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password."));

        if (!user.isActive()) {
            if ("RESIGNED".equalsIgnoreCase(user.getDeactivationReason())) {
                throw new DisabledException(
                        "You have left the organization. Please contact your HR or Admin for assistance.");
            }
            throw new DisabledException("User account is deactivated. Please contact your Admin.");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password.");
        }

        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        return issueTokens(user);
    }

    @Transactional
    public AuthResponse refresh(String rawRefreshToken) {
        String tokenHash = sha256Hex(rawRefreshToken);
        RefreshToken existing = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token."));

        if (existing.isRevoked()) {
            // Reuse of a revoked token indicates possible theft; revoke all active sessions for this user.
            refreshTokenRepository.revokeAllActiveByUserId(existing.getUser().getId(), Instant.now());
            throw new BadCredentialsException("Refresh token has already been used or revoked.");
        }

        if (existing.isExpired()) {
            existing.setRevokedAt(Instant.now());
            refreshTokenRepository.save(existing);
            throw new BadCredentialsException("Refresh token has expired.");
        }

        User user = existing.getUser();
        if (!user.isActive()) {
            existing.setRevokedAt(Instant.now());
            refreshTokenRepository.save(existing);
            if ("RESIGNED".equalsIgnoreCase(user.getDeactivationReason())) {
                throw new DisabledException(
                        "You have left the organization. Please contact your HR or Admin for assistance.");
            }
            throw new DisabledException("User account is deactivated. Please contact your Admin.");
        }
        if (!user.isActive()) {
            if ("RESIGNED".equalsIgnoreCase(user.getDeactivationReason())) {
                throw new DisabledException(
                        "You have left the organization. Please contact your HR or Admin for assistance.");
            }
            throw new DisabledException("User account is deactivated. Please contact your Admin.");
        }

        existing.setRevokedAt(Instant.now());
        refreshTokenRepository.save(existing);

        return issueTokens(user);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHash(sha256Hex(rawRefreshToken))
                .ifPresent(token -> {
                    if (!token.isRevoked()) {
                        token.setRevokedAt(Instant.now());
                        refreshTokenRepository.save(token);
                    }
                });
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(String email) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BadCredentialsException("Authenticated user no longer exists."));
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse updateProfile(String email, UpdateProfileRequest request) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BadCredentialsException("Authenticated user no longer exists."));
        user.setFullName(request.fullName().trim());
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BadCredentialsException("Authenticated user no longer exists."));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BusinessRuleException("New password must be different from your current password.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllActiveByUserId(user.getId(), Instant.now());
    }

    @Transactional
    public UserResponse uploadAvatar(String email, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException("Please select an image file to upload.");
        }
        if (file.getSize() > MAX_AVATAR_BYTES) {
            throw new BusinessRuleException("Avatar image must be 2 MB or smaller.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_AVATAR_TYPES.contains(contentType.toLowerCase())) {
            throw new BusinessRuleException("Only PNG, JPEG, or WebP images are supported.");
        }

        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BadCredentialsException("Authenticated user no longer exists."));
        try {
            user.setAvatarData(file.getBytes());
        } catch (IOException ex) {
            throw new BusinessRuleException("Failed to read uploaded image file.");
        }
        user.setAvatarContentType(contentType.toLowerCase());
        user.setAvatarUpdatedAt(Instant.now());
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse deleteAvatar(String email) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BadCredentialsException("Authenticated user no longer exists."));
        user.setAvatarData(null);
        user.setAvatarContentType(null);
        user.setAvatarUpdatedAt(null);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public AvatarPayload getUserAvatar(UUID userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || user.getAvatarData() == null || user.getAvatarContentType() == null) {
            return null;
        }
        return new AvatarPayload(user.getAvatarData(), user.getAvatarContentType());
    }

    public record AvatarPayload(byte[] data, String contentType) {}

    private AuthResponse issueTokens(User user) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = generateOpaqueToken();

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setTokenHash(sha256Hex(rawRefreshToken));
        refreshToken.setExpiresAt(Instant.now().plus(refreshTokenTtlDays, ChronoUnit.DAYS));
        refreshTokenRepository.save(refreshToken);

        return new AuthResponse(
                accessToken,
                rawRefreshToken,
                "Bearer",
                jwtService.getAccessTokenTtlSeconds(),
                UserResponse.from(user));
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
