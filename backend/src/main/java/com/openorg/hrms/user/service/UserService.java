package com.openorg.hrms.user.service;

import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.dto.CreateUserRequest;
import com.openorg.hrms.user.dto.UserResponse;
import com.openorg.hrms.user.model.Role;
import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.model.User;
import com.openorg.hrms.user.repository.RefreshTokenRepository;
import com.openorg.hrms.user.repository.RoleRepository;
import com.openorg.hrms.user.repository.UserRepository;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers() {
        return userRepository.findAll().stream()
                .sorted(Comparator.comparing(User::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(UserResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserResponse getById(UUID id) {
        return UserResponse.from(findEntityById(id));
    }

    @Transactional(readOnly = true)
    public User findEntityById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
    }

    @Transactional(readOnly = true)
    public long countUsers() {
        return userRepository.count();
    }

    @Transactional
    public User createUserEntity(CreateUserRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("A user with email '" + normalizedEmail + "' already exists.");
        }

        Set<Role> resolvedRoles = resolveRoles(request.roles());

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setFullName(request.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setActive(true);
        user.setRoles(resolvedRoles);

        return userRepository.save(user);
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        return UserResponse.from(createUserEntity(request));
    }

    @Transactional
    public UserResponse updateRoles(UUID userId, Set<RoleName> roles, UUID actorUserId) {
        if (actorUserId != null && actorUserId.equals(userId) && !roles.contains(RoleName.ADMIN)) {
            throw new BusinessRuleException("You cannot remove your own ADMIN role.");
        }
        User user = findEntityById(userId);
        user.setRoles(resolveRoles(roles));
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse setActiveStatus(UUID userId, boolean active) {
        User user = findEntityById(userId);
        user.setActive(active);
        if (active) {
            user.setDeactivationReason(null);
        } else {
            user.setDeactivationReason("ADMIN_DISABLED");
            refreshTokenRepository.revokeAllActiveByUserId(user.getId(), Instant.now());
        }
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public void deactivateForResignation(UUID userId) {
        User user = findEntityById(userId);
        user.setActive(false);
        user.setDeactivationReason("RESIGNED");
        userRepository.save(user);
        refreshTokenRepository.revokeAllActiveByUserId(user.getId(), Instant.now());
        log.info("Deactivated user '{}' and revoked active sessions due to approved resignation.", user.getEmail());
    }

    @Transactional
    public void resetPassword(UUID targetUserId, String newPassword, String actorEmail) {
        User target = findEntityById(targetUserId);
        target.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(target);
        refreshTokenRepository.revokeAllActiveByUserId(target.getId(), Instant.now());
        log.info("Admin '{}' reset password and revoked active sessions for user '{}'.",
                actorEmail, target.getEmail());
    }

    private Set<Role> resolveRoles(Set<RoleName> roleNames) {
        List<Role> found = roleRepository.findByNameIn(roleNames);
        if (found.size() != roleNames.size()) {
            throw new ResourceNotFoundException("One or more requested roles do not exist.");
        }
        return new HashSet<>(found);
    }
}
