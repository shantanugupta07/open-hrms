package com.openorg.hrms.employee.model;

import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.model.Designation;
import com.openorg.hrms.shared.model.BaseAuditEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "employee_job_changes")
public class EmployeeJobChange extends BaseAuditEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Enumerated(EnumType.STRING)
    @Column(name = "change_type", nullable = false, length = 20)
    private JobChangeType changeType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "previous_designation_id")
    private Designation previousDesignation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "new_designation_id")
    private Designation newDesignation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "previous_department_id")
    private Department previousDepartment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "new_department_id")
    private Department newDepartment;

    @Column(name = "previous_base_salary", precision = 12, scale = 2)
    private BigDecimal previousBaseSalary;

    @Column(name = "new_base_salary", precision = 12, scale = 2)
    private BigDecimal newBaseSalary;

    @Column(name = "effective_date", nullable = false)
    private LocalDate effectiveDate;

    @Column(name = "reason", length = 500)
    private String reason;

    public Employee getEmployee() {
        return employee;
    }

    public void setEmployee(Employee employee) {
        this.employee = employee;
    }

    public JobChangeType getChangeType() {
        return changeType;
    }

    public void setChangeType(JobChangeType changeType) {
        this.changeType = changeType;
    }

    public Designation getPreviousDesignation() {
        return previousDesignation;
    }

    public void setPreviousDesignation(Designation previousDesignation) {
        this.previousDesignation = previousDesignation;
    }

    public Designation getNewDesignation() {
        return newDesignation;
    }

    public void setNewDesignation(Designation newDesignation) {
        this.newDesignation = newDesignation;
    }

    public Department getPreviousDepartment() {
        return previousDepartment;
    }

    public void setPreviousDepartment(Department previousDepartment) {
        this.previousDepartment = previousDepartment;
    }

    public Department getNewDepartment() {
        return newDepartment;
    }

    public void setNewDepartment(Department newDepartment) {
        this.newDepartment = newDepartment;
    }

    public BigDecimal getPreviousBaseSalary() {
        return previousBaseSalary;
    }

    public void setPreviousBaseSalary(BigDecimal previousBaseSalary) {
        this.previousBaseSalary = previousBaseSalary;
    }

    public BigDecimal getNewBaseSalary() {
        return newBaseSalary;
    }

    public void setNewBaseSalary(BigDecimal newBaseSalary) {
        this.newBaseSalary = newBaseSalary;
    }

    public LocalDate getEffectiveDate() {
        return effectiveDate;
    }

    public void setEffectiveDate(LocalDate effectiveDate) {
        this.effectiveDate = effectiveDate;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }
}
