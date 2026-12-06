package com.openorg.hrms.shared.event;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Internal Spring application event published when HR gives final approval
 * on an employee's resignation so sibling modules (Project, Payroll) can
 * cleanly deactivate active allocations and salary structures without tight coupling.
 */
public class EmployeeOffboardedEvent {

    private final UUID employeeId;
    private final LocalDate exitDate;

    public EmployeeOffboardedEvent(UUID employeeId, LocalDate exitDate) {
        this.employeeId = employeeId;
        this.exitDate = exitDate;
    }

    public UUID getEmployeeId() {
        return employeeId;
    }

    public LocalDate getExitDate() {
        return exitDate;
    }
}
