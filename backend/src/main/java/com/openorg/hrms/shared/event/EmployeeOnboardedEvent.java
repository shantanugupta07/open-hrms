package com.openorg.hrms.shared.event;

import java.util.Set;

/**
 * Domain event published when HR/Admin onboards a new employee with a login account.
 * Handled asynchronously after database commit to send the welcome & credentials email.
 */
public record EmployeeOnboardedEvent(
        String employeeCode,
        String fullName,
        String workEmail,
        String temporaryPassword,
        Set<String> roles) {
}
