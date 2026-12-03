package com.openorg.hrms.user.service;

import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import com.openorg.hrms.user.dto.CreateUserRequest;
import com.openorg.hrms.user.dto.UserResponse;
import com.openorg.hrms.user.model.Role;
import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.model.User;
import com.openorg.hrms.user.repository.RoleRepository;
import com.openorg.hrms.user.repository.UserRepository;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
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
    public UserResponse updateRoles(UUID userId, Set<RoleName> roles) {
        User user = findEntityById(userId);
        user.setRoles(resolveRoles(roles));
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse setActiveStatus(UUID userId, boolean active) {
        User user = findEntityById(userId);
        user.setActive(active);
        return UserResponse.from(userRepository.save(user));
    }

    private Set<Role> resolveRoles(Set<RoleName> roleNames) {
        List<Role> found = roleRepository.findByNameIn(roleNames);
        if (found.size() != roleNames.size()) {
            throw new ResourceNotFoundException("One or more requested roles do not exist.");
        }
        return new HashSet<>(found);
    }
}
