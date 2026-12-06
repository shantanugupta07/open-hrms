package com.openorg.hrms.shared.mail;

import com.openorg.hrms.shared.event.EmployeeOnboardedEvent;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.HtmlUtils;

/**
 * Asynchronous SMTP email notification service for OpenOrg HRMS.
 * Uses @TransactionalEventListener(AFTER_COMMIT) + @Async("batchExecutor") so
 * SMTP latency or outages never slow down or roll back HR onboarding transactions.
 */
@Service
public class EmailNotificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final boolean mailEnabled;
    private final String fromAddress;
    private final String smtpUsername;
    private final String publicUrl;

    public EmailNotificationService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.mail.enabled:false}") boolean mailEnabled,
            @Value("${app.mail.from:}") String fromAddress,
            @Value("${spring.mail.username:}") String smtpUsername,
            @Value("${app.mail.public-url:http://localhost:3010}") String publicUrl) {
        this.mailSenderProvider = mailSenderProvider;
        this.mailEnabled = mailEnabled;
        this.fromAddress = fromAddress;
        this.smtpUsername = smtpUsername;
        this.publicUrl = publicUrl != null ? publicUrl.replaceAll("/+$", "") : "http://localhost:3010";
    }

    @Async("batchExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onEmployeeOnboarded(EmployeeOnboardedEvent event) {
        sendWelcomeCredentialsEmail(event);
    }

    public void sendWelcomeCredentialsEmail(EmployeeOnboardedEvent event) {
        if (!mailEnabled) {
            log.info("[MAIL DISABLED] Skipping welcome email for '{}' ({}). Set MAIL_ENABLED=true to enable SMTP.",
                    event.fullName(), event.workEmail());
            return;
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null) {
            log.warn("MAIL_ENABLED=true but no JavaMailSender bean is available; skipping email to '{}'.",
                    event.workEmail());
            return;
        }

        String sender = (fromAddress != null && !fromAddress.isBlank()) ? fromAddress.trim() : smtpUsername;
        if (sender == null || sender.isBlank()) {
            log.warn("MAIL_ENABLED=true but neither MAIL_FROM nor SMTP_USERNAME is configured; skipping email to '{}'.",
                    event.workEmail());
            return;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(sender);
            helper.setTo(event.workEmail());
            helper.setSubject("Welcome to OpenOrg — Your Workspace Login Credentials");
            helper.setText(buildPlainText(event), buildWarmAtelierHtml(event));

            mailSender.send(message);
            log.info("Welcome credentials email sent to '{}' ({}).", event.workEmail(), event.employeeCode());
        } catch (Exception ex) {
            log.error("Failed to send welcome email to '{}': {}", event.workEmail(), ex.getMessage(), ex);
        }
    }

    String buildPlainText(EmployeeOnboardedEvent event) {
        String loginUrl = publicUrl + "/login";
        String rolesText = (event.roles() == null || event.roles().isEmpty())
                ? "EMPLOYEE"
                : String.join(", ", event.roles());
        return """
                Welcome to OpenOrg, %s!

                Your workspace account has been provisioned by HR. Here are your sign-in details:

                  Employee Code : %s
                  Work Email    : %s
                  Temp Password : %s
                  Assigned Role : %s
                  Sign-In URL   : %s

                For your security, please sign in and update your password right away under:
                Profile & Settings -> Change Password.

                — OpenOrg People Operations
                """.formatted(
                event.fullName(),
                event.employeeCode(),
                event.workEmail(),
                event.temporaryPassword(),
                rolesText,
                loginUrl);
    }

    String buildWarmAtelierHtml(EmployeeOnboardedEvent event) {
        String name = HtmlUtils.htmlEscape(event.fullName());
        String code = HtmlUtils.htmlEscape(event.employeeCode());
        String email = HtmlUtils.htmlEscape(event.workEmail());
        String password = HtmlUtils.htmlEscape(event.temporaryPassword());
        String roles = HtmlUtils.htmlEscape(
                (event.roles() == null || event.roles().isEmpty())
                        ? "EMPLOYEE"
                        : String.join(" · ", event.roles()));
        String loginUrl = HtmlUtils.htmlEscape(publicUrl + "/login");

        return """
                <!doctype html>
                <html lang="en">
                <body style="margin:0;padding:0;background-color:#F5F2EB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1A1815;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FDFCF9;border:1px solid #E5DEC9;border-radius:20px;overflow:hidden;">
                          <tr>
                            <td style="background-color:#15362C;padding:28px 32px;color:#F5F2EB;">
                              <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E8B87D;font-weight:600;">
                                OpenOrg · People &amp; Billing Atelier
                              </div>
                              <h1 style="margin:8px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:600;color:#FDFCF9;">
                                Welcome aboard, %s.
                              </h1>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:28px 32px;">
                              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#464038;">
                                Your OpenOrg HRMS workspace account is ready. Use the temporary credentials below to sign in, clock in for your shift, and access your profile.
                              </p>
                              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="background-color:#F5F2EB;border:1px solid #E5DEC9;border-radius:14px;padding:16px 20px;">
                                <tr>
                                  <td style="padding:6px 0;font-size:12px;color:#7A7267;width:140px;">Employee Code</td>
                                  <td style="padding:6px 0;font-size:13px;font-weight:600;font-family:monospace;color:#1A1815;">%s</td>
                                </tr>
                                <tr>
                                  <td style="padding:6px 0;font-size:12px;color:#7A7267;">Work Email</td>
                                  <td style="padding:6px 0;font-size:13px;font-weight:600;font-family:monospace;color:#1A1815;">%s</td>
                                </tr>
                                <tr>
                                  <td style="padding:6px 0;font-size:12px;color:#7A7267;">Temporary Password</td>
                                  <td style="padding:6px 0;font-size:14px;font-weight:700;font-family:monospace;color:#1B4D3E;">%s</td>
                                </tr>
                                <tr>
                                  <td style="padding:6px 0;font-size:12px;color:#7A7267;">Assigned Role</td>
                                  <td style="padding:6px 0;font-size:12px;font-weight:600;font-family:monospace;color:#5E584F;">%s</td>
                                </tr>
                              </table>
                              <div style="margin:24px 0;">
                                <a href="%s" style="display:inline-block;background-color:#1B4D3E;color:#FDFCF9;text-decoration:none;font-size:14px;font-weight:600;padding:12px 26px;border-radius:9999px;">
                                  Sign in to OpenOrg &rarr;
                                </a>
                              </div>
                              <p style="margin:0;font-size:12px;line-height:1.5;color:#7A7267;border-top:1px solid #EFE9DC;padding-top:16px;">
                                <strong style="color:#C45D3E;">Security Reminder:</strong> Please change this temporary password immediately after signing in via <em>Profile &amp; Settings &rarr; Change Password</em>.
                              </p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(name, code, email, password, roles, loginUrl);
    }
}
