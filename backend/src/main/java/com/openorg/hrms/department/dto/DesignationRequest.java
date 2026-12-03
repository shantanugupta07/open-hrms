package com.openorg.hrms.department.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record DesignationRequest(
        @NotBlank(message = "Designation title is required")
        @Size(max = 120)
        String title,

        @Size(max = 40)
        String level,

        UUID departmentId,

        Boolean active) {
}
