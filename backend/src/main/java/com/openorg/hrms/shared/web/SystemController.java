package com.openorg.hrms.shared.web;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/system")
@Tag(name = "System", description = "System status and diagnostics endpoints")
public class SystemController {

    private final JdbcTemplate jdbcTemplate;
    private final String appVersion;
    private final boolean demoSeedEnabled;

    public SystemController(
            DataSource dataSource,
            @Value("${app.version:0.1.0-SNAPSHOT}") String appVersion,
            @Value("${app.seed-demo-data:false}") boolean demoSeedEnabled) {
        this.jdbcTemplate = new JdbcTemplate(dataSource);
        this.appVersion = appVersion;
        this.demoSeedEnabled = demoSeedEnabled;
    }

    @GetMapping("/info")
    @Operation(summary = "Get system status and database connectivity info")
    public SystemInfoResponse getSystemInfo() {
        Integer dbCheck = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        String dbStatus = (dbCheck != null && dbCheck == 1) ? "UP" : "DOWN";
        return new SystemInfoResponse(
                "OpenOrg HRMS",
                appVersion,
                "UP",
                dbStatus,
                demoSeedEnabled,
                Instant.now());
    }

    public record SystemInfoResponse(
            String application,
            String version,
            String status,
            String database,
            boolean demoSeedEnabled,
            Instant timestamp) {
    }
}
