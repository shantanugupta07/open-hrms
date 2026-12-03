package com.openorg.hrms.user.dto;

import com.openorg.hrms.user.model.RoleName;
import jakarta.validation.constraints.NotEmpty;
import java.util.Set;

public record UpdateUserRolesRequest(
        @NotEmpty(message = "At least one role must be assigned")
        Set<RoleName> roles) {
}
