package com.openorg.hrms.employee.model;

import com.openorg.hrms.shared.model.BaseAuditEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "holidays")
public class Holiday extends BaseAuditEntity {

    @Column(name = "holiday_date", nullable = false, unique = true)
    private LocalDate holidayDate;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "optional_holiday", nullable = false)
    private boolean optionalHoliday = false;

    public LocalDate getHolidayDate() {
        return holidayDate;
    }

    public void setHolidayDate(LocalDate holidayDate) {
        this.holidayDate = holidayDate;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public boolean isOptionalHoliday() {
        return optionalHoliday;
    }

    public void setOptionalHoliday(boolean optionalHoliday) {
        this.optionalHoliday = optionalHoliday;
    }
}
