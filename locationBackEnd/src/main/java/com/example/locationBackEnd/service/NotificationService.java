package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContractView;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final ObjectProvider<JavaMailSender> mail;
    private final AgencyService agency;

    @Value("${app.mail.from:no-reply@autodrive.local}") private String from;
    @Value("${app.public-web-url:http://localhost:4200}") private String webUrl;

    @Async
    public void newReservation(ContractView v, byte[] pdf, Long reservationId) {
        JavaMailSender sender = mail.getIfAvailable();
        String to = agency.settings().getEmail();
        if (sender == null || to == null || to.isBlank()) { log.warn("E-mail non configuré : notification ignorée"); return; }
        try {
            MimeMessage msg = sender.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, true, "UTF-8");
            h.setFrom(from);
            h.setTo(to);
            h.setSubject("Nouvelle réservation " + v.number() + " : " + v.client().name());
            h.setText(body(v), true);
            h.addAttachment(v.number() + ".pdf", new ByteArrayResource(pdf), "application/pdf");
            sender.send(msg);
        } catch (Exception e) {
            log.error("Envoi de l'e-mail impossible", e);
        }
    }

    private String body(ContractView v) {
        return """
            <div style="font-family:Arial,sans-serif;color:#0b1220">
              <h2>Nouvelle réservation %s</h2>
              <p><b>Client :</b> %s<br><b>Téléphone :</b> %s<br><b>E-mail :</b> %s</p>
              <p><b>Voiture :</b> %s<br><b>Période :</b> %s → %s (%d jour(s))<br><b>Options :</b> %s</p>
              <p><b>Total :</b> %.2f €<br><b>Dépôt de garantie :</b> %.2f €</p>
              <p>Le contrat signé est joint à ce message.</p>
              <p><a href="%s/admin">Ouvrir le tableau de bord</a></p>
            </div>""".formatted(e(v.number()), e(v.client().name()), e(v.client().phone()), e(v.client().email()),
                e(v.vehicle().name()), v.rental().start(), v.rental().end(), v.rental().days(),
                e(v.rental().extras().isBlank() ? "Aucune" : v.rental().extras()),
                v.pricing().total(), v.deposit(), webUrl);
    }

    private static String e(String s) { return HtmlUtils.htmlEscape(s == null ? "" : s); }
}
