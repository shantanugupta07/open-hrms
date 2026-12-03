package com.openorg.hrms.user.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.openorg.hrms.user.model.Role;
import com.openorg.hrms.user.model.RoleName;
import com.openorg.hrms.user.model.User;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private final JwtService jwtService = new JwtService("test-secret-key-for-openorg-hrms-unit-tests", 15);

    @Test
    void generatesAndValidatesAccessToken() {
        Role adminRole = new Role();
        adminRole.setName(RoleName.ADMIN);

        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("admin@openorg.com");
        user.setFullName("Aarav Mehta");
        user.setRoles(Set.of(adminRole));

        String token = jwtService.generateAccessToken(user);

        assertThat(jwtService.isValid(token)).isTrue();
        assertThat(jwtService.extractEmail(token)).isEqualTo("admin@openorg.com");
        assertThat(jwtService.extractUserId(token)).isEqualTo(user.getId());
    }

    @Test
    void rejectsTamperedToken() {
        assertThat(jwtService.isValid("invalid.jwt.token")).isFalse();
    }
}
