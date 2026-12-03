package com.openorg.hrms.project.model;

import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.shared.model.BaseAuditEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "project_allocations")
public class ProjectAllocation extends BaseAuditEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(name = "role_on_project", length = 80)
    private String roleOnProject;

    @Column(name = "override_hourly_rate", precision = 10, scale = 2)
    private BigDecimal overrideHourlyRate;

    @Column(name = "allocation_percent", nullable = false)
    private int allocationPercent = 100;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    public Project getProject() {
        return project;
    }

    public void setProject(Project project) {
        this.project = project;
    }

    public Employee getEmployee() {
        return employee;
    }

    public void setEmployee(Employee employee) {
        this.employee = employee;
    }

    public String getRoleOnProject() {
        return roleOnProject;
    }

    public void setRoleOnProject(String roleOnProject) {
        this.roleOnProject = roleOnProject;
    }

    public BigDecimal getOverrideHourlyRate() {
        return overrideHourlyRate;
    }

    public void setOverrideHourlyRate(BigDecimal overrideHourlyRate) {
        this.overrideHourlyRate = overrideHourlyRate;
    }

    public int getAllocationPercent() {
        return allocationPercent;
    }

    public void setAllocationPercent(int allocationPercent) {
        this.allocationPercent = allocationPercent;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public void setStartDate(LocalDate startDate) {
        this.startDate = startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public void setEndDate(LocalDate endDate) {
        this.endDate = endDate;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
