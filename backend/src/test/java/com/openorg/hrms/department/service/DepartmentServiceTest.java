package com.openorg.hrms.department.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DepartmentServiceTest {

    private final DepartmentService service = new DepartmentService(null);

    @Test
    void validateNoParentCycleRejectsSelfAndDescendantParent() {
        Department root = dept("EXEC", "Executive", null);
        Department eng = dept("ENG", "Engineering", root);
        Department plat = dept("PLAT", "Platform", eng);

        assertThatThrownBy(() -> service.validateNoParentCycle(root.getId(), root))
                .isInstanceOf(BusinessRuleException.class);

        assertThatThrownBy(() -> service.validateNoParentCycle(root.getId(), plat))
                .isInstanceOf(BusinessRuleException.class);
    }

    private Department dept(String code, String name, Department parent) {
        Department d = new Department();
        d.setId(UUID.randomUUID());
        d.setCode(code);
        d.setName(name);
        d.setParentDepartment(parent);
        return d;
    }
}
