package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.Holiday;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public record HolidayRequest(
        @NotNull(message = "Holiday date is required")
        LocalDate holidayDate,

        @NotBlank(message = "Holiday name is required")
        @Size(max = 120)
        String name,

        Boolean optionalHoliday) {

    public record Response(UUID id, LocalDate holidayDate, String name, boolean optionalHoliday) {
        public static Response from(Holiday h) {
            return new Response(h.getId(), h.getHolidayDate(), h.getName(), h.isOptionalHoliday());
        }
    }
}
