package com.openorg.hrms.shared.event;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Internal Spring application event published by the employee module when a promotion/demotion
 * includes a base salary revision, allowing the payroll module to update salary_structures
 * atomically inside the same transaction without circular module dependencies.
 */
public class EmployeeSalaryRevisionEvent {

    private final UUID employeeId;
    private final BigDecimal newBaseSalary;
    private final LocalDate effectiveDate;
    private BigDecimal previousBaseSalary;

    public EmployeeSalaryRevisionEvent(UUID employeeId, BigDecimal newBaseSalary, LocalDate effectiveDate) {
        this.employeeId = employeeId;
        this.newBaseSalary = newBaseSalary;
        this.effectiveDate = effectiveDate;
    }

    public UUID getEmployeeId() {
        return employeeId;
    }

    public BigDecimal getNewBaseSalary() {
        return newBaseSalary;
    }

    public LocalDate getEffectiveDate() {
        return effectiveDate;
    }

    public BigDecimal getPreviousBaseSalary() {
        return previousBaseSalary;
    }

    public void setPreviousBaseSalary(BigDecimal previousBaseSalary) {
        this.previousBaseSalary = previousBaseSalary;
    }
}
