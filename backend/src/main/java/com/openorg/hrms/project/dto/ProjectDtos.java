package com.openorg.hrms.project.dto;

import com.openorg.hrms.project.model.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public final class ProjectDtos {

    private ProjectDtos() {}

    public record ClientRequest(
            @NotBlank @Size(max = 30) String code,
            @NotBlank @Size(max = 150) String name,
            @Size(max = 120) String contactName,
            @Email @Size(max = 150) String contactEmail,
            @Size(max = 10) String billingCurrency,
            @Size(max = 500) String billingAddress,
            Boolean active) {
    }

    public record ClientResponse(
            UUID id,
            String code,
            String name,
            String contactName,
            String contactEmail,
            String billingCurrency,
            String billingAddress,
            boolean active) {
        public static ClientResponse from(Client c) {
            return new ClientResponse(
                    c.getId(),
                    c.getCode(),
                    c.getName(),
                    c.getContactName(),
                    c.getContactEmail(),
                    c.getBillingCurrency(),
                    c.getBillingAddress(),
                    c.isActive());
        }
    }

    public record ProjectRequest(
            @NotNull UUID clientId,
            @NotBlank @Size(max = 30) String code,
            @NotBlank @Size(max = 150) String name,
            @NotNull ProjectType projectType,
            @DecimalMin("0.00") BigDecimal defaultHourlyRate,
            LocalDate startDate,
            LocalDate endDate,
            ProjectStatus status) {
    }

    public record ProjectResponse(
            UUID id,
            UUID clientId,
            String clientCode,
            String clientName,
            String billingCurrency,
            String code,
            String name,
            ProjectType projectType,
            BigDecimal defaultHourlyRate,
            LocalDate startDate,
            LocalDate endDate,
            ProjectStatus status) {
        public static ProjectResponse from(Project p) {
            return new ProjectResponse(
                    p.getId(),
                    p.getClient().getId(),
                    p.getClient().getCode(),
                    p.getClient().getName(),
                    p.getClient().getBillingCurrency(),
                    p.getCode(),
                    p.getName(),
                    p.getProjectType(),
                    p.getDefaultHourlyRate(),
                    p.getStartDate(),
                    p.getEndDate(),
                    p.getStatus());
        }
    }

    public record AllocationRequest(
            @NotNull UUID employeeId,
            @Size(max = 80) String roleOnProject,
            @DecimalMin("0.00") BigDecimal overrideHourlyRate,
            @Min(1) @Max(100) Integer allocationPercent,
            LocalDate startDate,
            LocalDate endDate,
            Boolean active) {
    }

    public record AllocationResponse(
            UUID id,
            UUID projectId,
            String projectCode,
            String projectName,
            UUID employeeId,
            String employeeCode,
            String employeeName,
            String roleOnProject,
            BigDecimal overrideHourlyRate,
            BigDecimal effectiveHourlyRate,
            String billingCurrency,
            int allocationPercent,
            LocalDate startDate,
            LocalDate endDate,
            boolean active) {
        public static AllocationResponse from(ProjectAllocation a, BigDecimal effectiveRate) {
            return new AllocationResponse(
                    a.getId(),
                    a.getProject().getId(),
                    a.getProject().getCode(),
                    a.getProject().getName(),
                    a.getEmployee().getId(),
                    a.getEmployee().getEmployeeCode(),
                    a.getEmployee().getFullName(),
                    a.getRoleOnProject(),
                    a.getOverrideHourlyRate(),
                    effectiveRate,
                    a.getProject().getClient().getBillingCurrency(),
                    a.getAllocationPercent(),
                    a.getStartDate(),
                    a.getEndDate(),
                    a.isActive());
        }
    }

    /**
     * Rate-free projection for regular employees viewing their own assigned projects.
     * Deliberately excludes defaultHourlyRate and overrideHourlyRate.
     */
    public record MyProjectAllocationResponse(
            UUID allocationId,
            UUID projectId,
            String projectCode,
            String projectName,
            String clientName,
            ProjectType projectType,
            ProjectStatus projectStatus,
            String roleOnProject,
            int allocationPercent,
            LocalDate startDate,
            LocalDate endDate,
            boolean active) {
        public static MyProjectAllocationResponse from(ProjectAllocation a) {
            return new MyProjectAllocationResponse(
                    a.getId(),
                    a.getProject().getId(),
                    a.getProject().getCode(),
                    a.getProject().getName(),
                    a.getProject().getClient().getName(),
                    a.getProject().getProjectType(),
                    a.getProject().getStatus(),
                    a.getRoleOnProject(),
                    a.getAllocationPercent(),
                    a.getStartDate(),
                    a.getEndDate(),
                    a.isActive());
        }
    }
}
