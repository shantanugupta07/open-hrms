package com.openorg.hrms.employee.model;

import com.openorg.hrms.shared.model.BaseAuditEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "leave_types")
public class LeaveType extends BaseAuditEntity {

    @Column(name = "code", nullable = false, unique = true, length = 30)
    private String code;

    @Column(name = "name", nullable = false, length = 80)
    private String name;

    @Column(name = "default_annual_allocation", nullable = false, precision = 5, scale = 2)
    private BigDecimal defaultAnnualAllocation = BigDecimal.ZERO;

    @Column(name = "paid", nullable = false)
    private boolean paid = true;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public BigDecimal getDefaultAnnualAllocation() {
        return defaultAnnualAllocation;
    }

    public void setDefaultAnnualAllocation(BigDecimal defaultAnnualAllocation) {
        this.defaultAnnualAllocation = defaultAnnualAllocation;
    }

    public boolean isPaid() {
        return paid;
    }

    public void setPaid(boolean paid) {
        this.paid = paid;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
