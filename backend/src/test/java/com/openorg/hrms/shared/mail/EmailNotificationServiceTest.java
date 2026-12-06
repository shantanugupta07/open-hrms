package com.openorg.hrms.shared.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.openorg.hrms.shared.event.EmployeeOnboardedEvent;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.util.Properties;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;

class EmailNotificationServiceTest {

    @SuppressWarnings("unchecked")
    private ObjectProvider<JavaMailSender> providerOf(JavaMailSender sender) {
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(sender);
        return provider;
    }

    @Test
    void sendsWarmAtelierHtmlWelcomeEmailWhenEnabled() {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        MimeMessage mime = new MimeMessage(Session.getDefaultInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mime);

        EmailNotificationService service = new EmailNotificationService(
                providerOf(mailSender),
                true,
                "OpenOrg HRMS <noreply@openorg.com>",
                "noreply@openorg.com",
                "https://unflawed-snowman-chive.ngrok-free.dev/");

        EmployeeOnboardedEvent event = new EmployeeOnboardedEvent(
                "EMP-017", "Aisha <Admin>", "aisha@openorg.com", "Temp@9876", Set.of("FINANCE", "EMPLOYEE"));

        service.sendWelcomeCredentialsEmail(event);

        verify(mailSender, times(1)).send(mime);
        String html = service.buildWarmAtelierHtml(event);
        assertThat(html).contains("EMP-017");
        assertThat(html).contains("Temp@9876");
        assertThat(html).contains("Aisha &lt;Admin&gt;");
        assertThat(html).contains("https://unflawed-snowman-chive.ngrok-free.dev/login");
    }

    @Test
    void skipsSendingWhenMailDisabled() {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        EmailNotificationService service = new EmailNotificationService(
                providerOf(mailSender), false, "noreply@openorg.com", "noreply@openorg.com", "http://localhost:3010");

        service.sendWelcomeCredentialsEmail(new EmployeeOnboardedEvent(
                "EMP-018", "Sam Lee", "sam@openorg.com", "Welcome@123", Set.of("EMPLOYEE")));

        verify(mailSender, never()).send(any(MimeMessage.class));
    }

    @Test
    void swallowsSmtpErrorsGracefullyWithoutThrowing() {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        MimeMessage mime = new MimeMessage(Session.getDefaultInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mime);
        doThrow(new MailSendException("SMTP timeout")).when(mailSender).send(any(MimeMessage.class));

        EmailNotificationService service = new EmailNotificationService(
                providerOf(mailSender), true, "", "user@gmail.com", "http://localhost:3010");

        service.sendWelcomeCredentialsEmail(new EmployeeOnboardedEvent(
                "EMP-019", "Jordan Ray", "jordan@openorg.com", "Welcome@123", Set.of("EMPLOYEE")));

        verify(mailSender, times(1)).send(mime);
    }
}
