package com.example.locationBackEnd.service;

import com.example.locationBackEnd.repository.NotificationRepository;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class AsyncMailer {

    public record Inline(String cid, byte[] data, String type) {}
    public record MailJob(Long notificationId, String to, String subject, String html, List<Inline> inline, byte[] pdf, String pdfName) {}

    private final ObjectProvider<JavaMailSender> sender;
    private final NotificationRepository repo;
    @Value("${spring.mail.username:}") private String user;
    @Value("${app.mail.from:no-reply@autodrive.local}") private String from;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void on(MailJob j) {
        String status = "SENT", error = null;
        try { send(j.to(), j.subject(), j.html(), j.inline(), j.pdf(), j.pdfName()); }
        catch (Exception e) { status = "FAILED"; error = readable(e); log.error("E-mail non envoyé", e); }
        final String st = status, er = error;
        repo.findById(j.notificationId()).ifPresent(n -> { n.setEmailStatus(st); n.setEmailError(er); repo.save(n); });
    }

    public void send(String to, String subject, String html, List<Inline> inline, byte[] pdf, String pdfName) throws Exception {
        JavaMailSender s = sender.getIfAvailable();
        if (s == null || user == null || user.isBlank())
            throw new IllegalStateException("E-mail d’envoi non configuré : définissez MAIL_USER et MAIL_PASSWORD puis redémarrez le backend.");
        MimeMessage m = s.createMimeMessage();
        MimeMessageHelper h = new MimeMessageHelper(m, true, "UTF-8");
        h.setFrom(from); h.setTo(to); h.setSubject(subject);
        h.setText(html, true);                                   // the text first, then the inline images
        for (Inline i : inline) h.addInline(i.cid(), new ByteArrayResource(i.data()), i.type());
        if (pdf != null) h.addAttachment(pdfName, new ByteArrayResource(pdf), "application/pdf");
        s.send(m);
    }

    public static String readable(Throwable e) {
        Throwable r = e;
        while (r.getCause() != null) r = r.getCause();
        String msg = r.getMessage() == null ? r.getClass().getSimpleName() : r.getMessage();
        if (msg.contains("535") || msg.toLowerCase().contains("authentication"))
            msg += " Utilisez un mot de passe d’application Gmail (validation en 2 étapes requise).";
        return msg.length() > 280 ? msg.substring(0, 280) : msg;
    }
}