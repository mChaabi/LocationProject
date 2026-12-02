package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContractView;
import com.example.locationBackEnd.entity.AgencySettings;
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

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class NotificationService {

    public record Mail(String subject, String html, MailTemplates.Kind kind, byte[] pdf, String pdfName) {}

    private final NotificationRepository repo;
    private final AgencyService agency;
    private final ApplicationEventPublisher events;
    @Value("${app.public-web-url:http://localhost:4200}") private String webUrl;

    public Notification publish(String type, String title, String body, String link, Mail mail) {
        Notification n = new Notification();
        n.setType(type); n.setTitle(title); n.setBody(body); n.setLink(link);
        String to = recipient();
        if (mail == null) n.setEmailStatus("NONE");
        else if (to == null) { n.setEmailStatus("SKIPPED"); n.setEmailError("Aucune adresse de notification : renseignez-la dans Agence."); }
        else n.setEmailStatus("PENDING");
        n = repo.save(n);
        if ("PENDING".equals(n.getEmailStatus()))
            events.publishEvent(new AsyncMailer.MailJob(n.getId(), to, mail.subject(), mail.html(), inline(mail.kind()), mail.pdf(), mail.pdfName()));
        return n;
    }

    /** Only the address the manager typed: a contract must never go to a placeholder */
    public String recipient() {
        String r = agency.settings().getNotifyEmail();
        return r == null || r.isBlank() ? null : r.trim();
    }

    public List<AsyncMailer.Inline> inline(MailTemplates.Kind kind) {
        byte[] b = MailTemplates.banner(kind);
        return b == null ? List.of() : List.of(new AsyncMailer.Inline("banner", b, "image/gif"));
    }

    public void newReservation(ContractView v, byte[] pdf, Long resId) {
        AgencySettings a = agency.settings();
        String link = "/admin?tab=reservations&open=" + resId;
        MailTemplates.Content c = new MailTemplates.Content(MailTemplates.Kind.RESERVATION,
                v.client().name() + " vient de réserver " + v.vehicle().name(), "Nouvelle réservation", "Une nouvelle réservation vous attend",
                "Le contrat a été signé par le client. Vérifiez son permis, puis acceptez la réservation.",
                List.of(new MailTemplates.Fact("Contrat", v.number()), new MailTemplates.Fact("Client", v.client().name()),
                        new MailTemplates.Fact("Téléphone", nz(v.client().phone())), new MailTemplates.Fact("Voiture", v.vehicle().name()),
                        new MailTemplates.Fact("Période", v.rental().start() + " → " + v.rental().end() + " (" + v.rental().days() + " j)"),
                        new MailTemplates.Fact("Options", v.rental().extras().isBlank() ? "Aucune" : v.rental().extras()),
                        new MailTemplates.Fact("Total", money(v.pricing().total())), new MailTemplates.Fact("Dépôt de garantie", money(v.deposit()))),
                "Ouvrir le dossier", webUrl + link, "Le contrat signé est joint à ce message (PDF).", a.getName(), a.getAddress());
        publish("RESERVATION", "Nouvelle réservation " + v.number(),
                v.client().name() + " · " + v.vehicle().name() + " · " + v.rental().start() + " → " + v.rental().end(), link,
                new Mail("Nouvelle réservation " + v.number() + " : " + v.client().name(), MailTemplates.render(c), c.kind(), pdf, v.number() + ".pdf"));
    }

    public void documentUploaded(String client, String doc) {
        AgencySettings a = agency.settings();
        MailTemplates.Content c = new MailTemplates.Content(MailTemplates.Kind.DOCUMENT, client + " a envoyé un document",
                "Document à vérifier", "Un nouveau document attend votre validation",
                "Ouvrez-le, contrôlez qu’il est lisible et valide, puis validez-le ou refusez-le avec un motif.",
                List.of(new MailTemplates.Fact("Client", client), new MailTemplates.Fact("Document", doc), new MailTemplates.Fact("Statut", "En vérification")),
                "Vérifier le document", webUrl + "/admin?tab=clients", "Si vous refusez le document, le client voit le motif et peut en envoyer un autre.", a.getName(), a.getAddress());
        publish("DOCUMENT", "Nouveau document à vérifier", client + " · " + doc, "/admin?tab=clients",
                new Mail("Document à vérifier : " + client, MailTemplates.render(c), c.kind(), null, null));
    }

    public void stateConfirmed(Long resId, String client, String car) {
        AgencySettings a = agency.settings();
        String link = "/admin?tab=reservations&open=" + resId;
        MailTemplates.Content c = new MailTemplates.Content(MailTemplates.Kind.STATE, client + " a confirmé l’état du véhicule",
                "État confirmé", "Le client a validé l’état du véhicule",
                "Il a consulté les photos et la vidéo avant la location. C’est votre preuve en cas de litige sur la garantie.",
                List.of(new MailTemplates.Fact("Client", client), new MailTemplates.Fact("Voiture", car), new MailTemplates.Fact("Réservation", "n°" + resId)),
                "Ouvrir le dossier", webUrl + link, "La date, l’adresse IP et l’appareil de la confirmation sont enregistrés.", a.getName(), a.getAddress());
        publish("STATE", "État du véhicule confirmé", client + " · " + car, link,
                new Mail("État du véhicule confirmé : " + client, MailTemplates.render(c), c.kind(), null, null));
    }

    public Mail testMail(String to) {
        AgencySettings a = agency.settings();
        MailTemplates.Content c = new MailTemplates.Content(MailTemplates.Kind.RESERVATION, "Vos notifications fonctionnent",
                "Test", "Tout fonctionne ✅", "Vous recevrez un e-mail comme celui-ci pour chaque réservation, document ou confirmation de vos clients.",
                List.of(new MailTemplates.Fact("Destinataire", to), new MailTemplates.Fact("Envoyé le", LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))),
                        new MailTemplates.Fact("Statut", "Notifications actives")),
                "Ouvrir AutoDrive", webUrl + "/admin", "Ceci est un message de test.", a.getName(), a.getAddress());
        return new Mail("Test AutoDrive : tout fonctionne ✅", MailTemplates.render(c), c.kind(), null, null);
    }

    private static String nz(String s) { return s == null || s.isBlank() ? "—" : s; }
    private static String money(double v) { return String.format(Locale.FRANCE, "%.2f €", v); }
}
