package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContractView;
import com.example.locationBackEnd.entity.Notification;
import com.example.locationBackEnd.repository.NotificationRepository;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository repo;
    private final AgencyService agency;
    private final ApplicationEventPublisher events;
    @Value("${app.public-web-url:http://localhost:4200}") private String webUrl;

    public Notification publish(String type, String title, String body, String link,
                                String mailSubject, String mailHtml, byte[] pdf, String pdfName) {
        Notification n = new Notification();
        n.setType(type); n.setTitle(title); n.setBody(body); n.setLink(link);
        String to = recipient();
        if (mailSubject == null) n.setEmailStatus("NONE");
        else if (to == null) { n.setEmailStatus("SKIPPED"); n.setEmailError("Aucune adresse de notification : renseignez-la dans Agence."); }
        else n.setEmailStatus("PENDING");
        n = repo.save(n);
        if ("PENDING".equals(n.getEmailStatus()))
            events.publishEvent(new AsyncMailer.MailJob(n.getId(), to, mailSubject, mailHtml, pdf, pdfName));
        return n;
    }

    /** Only the address the manager typed. Never the public agency address: a contract must not go to a placeholder. */
    public String recipient() {
        String r = agency.settings().getNotifyEmail();
        return r == null || r.isBlank() ? null : r.trim();
    }

    public void newReservation(ContractView v, byte[] pdf, Long reservationId) {
        String html = """
            <div style="font-family:Arial,sans-serif;color:#0b1220">
              <h2>Nouvelle réservation %s</h2>
              <p><b>Client :</b> %s<br><b>Téléphone :</b> %s<br><b>E-mail :</b> %s</p>
              <p><b>Voiture :</b> %s<br><b>Période :</b> %s → %s (%d jour(s))<br><b>Options :</b> %s</p>
              <p><b>Total :</b> %.2f €<br><b>Dépôt de garantie :</b> %.2f €</p>
              <p>Le contrat signé est joint à ce message.</p>
              <p><a href="%s/admin?tab=reservations&open=%d">Ouvrir le dossier</a></p>
            </div>""".formatted(e(v.number()), e(v.client().name()), e(v.client().phone()), e(v.client().email()),
                e(v.vehicle().name()), v.rental().start(), v.rental().end(), v.rental().days(),
                e(v.rental().extras().isBlank() ? "Aucune" : v.rental().extras()),
                v.pricing().total(), v.deposit(), webUrl, reservationId);
        publish("RESERVATION", "Nouvelle réservation " + v.number(),
                v.client().name() + " · " + v.vehicle().name() + " · " + v.rental().start() + " → " + v.rental().end(),
                "/admin?tab=reservations&open=" + reservationId,
                "Nouvelle réservation " + v.number() + " : " + v.client().name(), html, pdf, v.number() + ".pdf");
    }

    private static String e(String s) { return HtmlUtils.htmlEscape(s == null ? "" : s); }
}
