package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.EmploymentType;
import com.openorg.hrms.user.model.RoleName;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

public record CreateEmployeeRequest(
        @NotBlank(message = "Employee code is required")
        @Size(max = 30)
        String employeeCode,

        @NotBlank(message = "First name is required")
        @Size(max = 80)
        String firstName,

        @NotBlank(message = "Last name is required")
        @Size(max = 80)
        String lastName,

        @NotBlank(message = "Work email is required")
        @Email(message = "Invalid email format")
        @Size(max = 150)
        String workEmail,

        @Size(max = 40)
        String phone,

        UUID departmentId,
        UUID designationId,
        UUID reportingManagerId,

        @NotNull(message = "Employment type is required")
        EmploymentType employmentType,

        @NotNull(message = "Join date is required")
        LocalDate joinDate,

        // Optional: link existing user OR auto-create a user account during onboarding
        UUID userId,
        Boolean createUserAccount,
        @Size(min = 8, max = 100)
        String initialPassword,
        Set<RoleName> userRoles,
        Boolean sendWelcomeEmail) {

    public CreateEmployeeRequest(
            String employeeCode,
            String firstName,
            String lastName,
            String workEmail,
            String phone,
            UUID departmentId,
            UUID designationId,
            UUID reportingManagerId,
            EmploymentType employmentType,
            LocalDate joinDate,
            UUID userId,
            Boolean createUserAccount,
            String initialPassword,
            Set<RoleName> userRoles) {
        this(employeeCode, firstName, lastName, workEmail, phone, departmentId, designationId,
                reportingManagerId, employmentType, joinDate, userId, createUserAccount,
                initialPassword, userRoles, Boolean.TRUE);
    }
}
