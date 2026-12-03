package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.EmploymentStatus;
import com.openorg.hrms.employee.model.EmploymentType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public record UpdateEmployeeRequest(
        @NotBlank(message = "First name is required")
        @Size(max = 80)
        String firstName,

        @NotBlank(message = "Last name is required")
        @Size(max = 80)
        String lastName,

        @Size(max = 40)
        String phone,

        UUID departmentId,
        UUID designationId,
        UUID reportingManagerId,

        @NotNull(message = "Employment type is required")
        EmploymentType employmentType,

        @NotNull(message = "Employment status is required")
        EmploymentStatus employmentStatus,

        @NotNull(message = "Join date is required")
        LocalDate joinDate,

        LocalDate exitDate) {
}
