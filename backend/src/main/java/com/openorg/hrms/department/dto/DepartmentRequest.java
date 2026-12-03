package com.openorg.hrms.department.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record DepartmentRequest(
        @NotBlank(message = "Department code is required")
        @Size(max = 30)
        String code,

        @NotBlank(message = "Department name is required")
        @Size(max = 120)
        String name,

        @Size(max = 50)
        String costCenter,

        UUID parentDepartmentId,

        Boolean active) {
}
