package com.openorg.hrms.employee.web;

import com.openorg.hrms.employee.dto.HolidayRequest;
import com.openorg.hrms.employee.service.HolidayService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/holidays")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Holidays")
public class HolidayController {

    private final HolidayService holidayService;

    public HolidayController(HolidayService holidayService) {
        this.holidayService = holidayService;
    }

    @GetMapping
    public List<HolidayRequest.Response> list(@RequestParam(required = false) Integer year) {
        return holidayService.listAll(year);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public HolidayRequest.Response create(@Valid @RequestBody HolidayRequest request) {
        return holidayService.create(request);
    }
}
