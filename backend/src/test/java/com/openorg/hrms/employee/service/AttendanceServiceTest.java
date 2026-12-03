package com.openorg.hrms.employee.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.openorg.hrms.employee.model.AttendanceStatus;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class AttendanceServiceTest {

    private final AttendanceService service = new AttendanceService(null, null);

    @Test
    void computesWorkMinutesAndClassifiesFullVsHalfDay() {
        Instant in = Instant.parse("2026-12-03T09:00:00Z");
        Instant outFull = Instant.parse("2026-12-03T17:30:00Z");
        Instant outHalf = Instant.parse("2026-12-03T12:00:00Z");

        int fullMins = service.computeWorkMinutes(in, outFull);
        int halfMins = service.computeWorkMinutes(in, outHalf);

        assertThat(fullMins).isEqualTo(510);
        assertThat(service.classifyStatus(fullMins)).isEqualTo(AttendanceStatus.PRESENT);

        assertThat(halfMins).isEqualTo(180);
        assertThat(service.classifyStatus(halfMins)).isEqualTo(AttendanceStatus.HALF_DAY);
    }
}
