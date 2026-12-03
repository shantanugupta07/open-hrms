package com.openorg.hrms.project.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.openorg.hrms.project.model.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class ProjectServiceTest {

    private final ProjectService service = new ProjectService(null, null, null, null);

    @Test
    void resolveEffectiveHourlyRateFollowsPrecedence() {
        Project tmProject = new Project();
        tmProject.setProjectType(ProjectType.TIME_AND_MATERIALS);
        tmProject.setDefaultHourlyRate(new BigDecimal("120.00"));

        ProjectAllocation defaultAlloc = new ProjectAllocation();
        defaultAlloc.setProject(tmProject);
        defaultAlloc.setOverrideHourlyRate(null);

        ProjectAllocation overrideAlloc = new ProjectAllocation();
        overrideAlloc.setProject(tmProject);
        overrideAlloc.setOverrideHourlyRate(new BigDecimal("145.00"));

        assertThat(service.resolveEffectiveHourlyRate(tmProject, defaultAlloc))
                .isEqualByComparingTo("120.00");
        assertThat(service.resolveEffectiveHourlyRate(tmProject, overrideAlloc))
                .isEqualByComparingTo("145.00");

        Project nonBillable = new Project();
        nonBillable.setProjectType(ProjectType.NON_BILLABLE);
        nonBillable.setDefaultHourlyRate(new BigDecimal("100.00"));
        assertThat(service.resolveEffectiveHourlyRate(nonBillable, overrideAlloc))
                .isEqualByComparingTo("0.00");
    }
}
