package com.openorg.hrms.billing.web;

import com.openorg.hrms.billing.dto.AnalyticsDtos.BillingAnalyticsOverview;
import com.openorg.hrms.billing.dto.AnalyticsDtos.ProfitabilityOverview;
import com.openorg.hrms.billing.service.BillingAnalyticsService;
import com.openorg.hrms.billing.service.ProfitabilityAnalyticsService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/analytics")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Billing & Utilization Analytics")
public class AnalyticsController {

    private final BillingAnalyticsService analyticsService;
    private final ProfitabilityAnalyticsService profitabilityService;

    public AnalyticsController(
            BillingAnalyticsService analyticsService,
            ProfitabilityAnalyticsService profitabilityService) {
        this.analyticsService = analyticsService;
        this.profitabilityService = profitabilityService;
    }

    @GetMapping("/overview")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE', 'MANAGER')")
    public BillingAnalyticsOverview getOverview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return analyticsService.getOverview(from, to);
    }

    @GetMapping("/profitability")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    public ProfitabilityOverview getProfitability(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return profitabilityService.getProfitability(from, to);
    }
}
