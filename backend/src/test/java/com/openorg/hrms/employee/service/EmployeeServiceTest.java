package com.openorg.hrms.employee.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.openorg.hrms.employee.dto.OrgTreeNode;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.EmploymentStatus;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EmployeeServiceTest {

    private final EmployeeService service = new EmployeeService(null, null, null, null, null);

    @Test
    void validateNoManagerCycleRejectsSelfAssignment() {
        Employee alice = employee("EMP-1", "Alice", "Smith", null);

        assertThatThrownBy(() -> service.validateNoManagerCycle(alice.getId(), alice))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("Circular reporting hierarchy");
    }

    @Test
    void validateNoManagerCycleRejectsTwoAndThreeNodeCycles() {
        Employee ceo = employee("EMP-1", "Aarav", "CEO", null);
        Employee mgr = employee("EMP-2", "Rohan", "Mgr", ceo);
        Employee dev = employee("EMP-3", "Alice", "Dev", mgr);

        // 2-node cycle: ceo -> mgr -> ceo
        assertThatThrownBy(() -> service.validateNoManagerCycle(ceo.getId(), mgr))
                .isInstanceOf(BusinessRuleException.class);

        // 3-node cycle: ceo -> dev -> mgr -> ceo
        assertThatThrownBy(() -> service.validateNoManagerCycle(ceo.getId(), dev))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void assembleOrgTreeBuildsMultiLevelHierarchyInSinglePass() {
        Employee ceo = employee("EMP-1", "Aarav", "Mehta", null);
        Employee mgr = employee("EMP-2", "Rohan", "Kulkarni", ceo);
        Employee hr = employee("EMP-3", "Priya", "Nair", ceo);
        Employee dev1 = employee("EMP-4", "Alice", "Chen", mgr);
        Employee dev2 = employee("EMP-5", "Bob", "Martinez", mgr);

        List<OrgTreeNode> roots = service.assembleOrgTree(List.of(dev2, hr, ceo, dev1, mgr));

        assertThat(roots).hasSize(1);
        OrgTreeNode root = roots.getFirst();
        assertThat(root.fullName()).isEqualTo("Aarav Mehta");
        assertThat(root.directReports()).extracting(OrgTreeNode::fullName)
                .containsExactly("Priya Nair", "Rohan Kulkarni");

        OrgTreeNode rohanNode = root.directReports().get(1);
        assertThat(rohanNode.directReports()).extracting(OrgTreeNode::fullName)
                .containsExactly("Alice Chen", "Bob Martinez");
    }

    private Employee employee(String code, String first, String last, Employee manager) {
        Employee e = new Employee();
        e.setId(UUID.randomUUID());
        e.setEmployeeCode(code);
        e.setFirstName(first);
        e.setLastName(last);
        e.setWorkEmail(first.toLowerCase() + "@openorg.com");
        e.setEmploymentStatus(EmploymentStatus.ACTIVE);
        e.setReportingManager(manager);
        return e;
    }
}
