package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.AgencySettings;
import com.example.locationBackEnd.entity.Car;
import com.example.locationBackEnd.entity.Reservation;
import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.repository.CarRepository;
import com.example.locationBackEnd.repository.ReservationRepository;
import com.example.locationBackEnd.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ClientMailService {
    public enum Type { ACCEPTED, CANCELLED, REMINDER }

    private final ReservationRepository reservations;
    private final UserRepository users;
    private final CarRepository cars;
    private final AgencyService agency;
    private final AsyncMailer mailer;
    private final NotificationService notifications;
    private final ContractService contracts;
    @Value("${app.public-web-url:http://localhost:4200}") private String webUrl;

    @Async
    public void reservation(Long id, Type type) {
        try {
            Reservation r = reservations.findById(id).orElse(null);
            if (r == null) return;
            User u = users.findById(Long.valueOf(r.getUserId())).orElse(null);
            if (u == null || skip(u.getEmail())) return;
            Car c = cars.findById(r.getCarId()).orElse(null);
            String car = c == null ? "votre véhicule" : c.getMarque() + " " + c.getModele();
            AgencySettings a = agency.settings();
            List<MailTemplates.Fact> facts = List.of(
                    new MailTemplates.Fact("Voiture", car),
                    new MailTemplates.Fact("Réservation", "n°" + r.getId()),
                    new MailTemplates.Fact("Période", r.getDateDebut() + " → " + r.getDateFin()),
                    new MailTemplates.Fact("Total", r.getPrixTotal() == null ? "-" : String.format("%.2f €", r.getPrixTotal())));
            String hi = "Bonjour " + u.getPrenom() + ", ";
            MailTemplates.Content content; String subject;
            switch (type) {
                case ACCEPTED -> { subject = "✅ Votre réservation n°" + id + " est confirmée";
                    content = new MailTemplates.Content(MailTemplates.Kind.CONFIRMED, car + " vous attend", "Réservation confirmée", "C’est confirmé, " + u.getPrenom() + " !",
                            hi + "l’agence a accepté votre réservation. Présentez-vous à la date prévue avec votre permis de conduire et votre pièce d’identité.",
                            facts, "Voir ma réservation", webUrl + "/mes-reservations", "Votre contrat signé reste disponible dans votre espace.", a.getName(), a.getAddress()); }
                case REMINDER -> { subject = "⏰ Rendez-vous demain : " + car;
                    content = new MailTemplates.Content(MailTemplates.Kind.REMINDER, "Votre location commence demain", "Rappel de location", "À demain, " + u.getPrenom() + " !",
                            hi + "petit rappel : votre location commence demain. Pensez à apporter votre permis et votre pièce d’identité.",
                            facts, "Voir ma réservation", webUrl + "/mes-reservations", "Un empêchement ? Contactez l’agence au plus vite.", a.getName(), a.getAddress()); }
                default -> { subject = "Votre réservation n°" + id + " est annulée";
                    content = new MailTemplates.Content(MailTemplates.Kind.CANCELLED, "Réservation annulée", "Réservation annulée", "Votre réservation a été annulée",
                            hi + "votre réservation a été annulée. Vous pouvez en créer une nouvelle à tout moment.",
                            facts, "Choisir une autre voiture", webUrl + "/cars", "Une question ? Répondez simplement à ce message ou contactez l’agence.", a.getName(), a.getAddress()); }
            }
            send(u.getEmail(), subject, content);
        } catch (Exception e) { log.warn("E-mail client non envoyé : {}", e.getMessage()); }
    }

    @Async
    public void documentRefused(String userId, String label, String reason) {
        try {
            User u = users.findById(Long.valueOf(userId)).orElse(null);
            if (u == null || skip(u.getEmail())) return;
            AgencySettings a = agency.settings();
            MailTemplates.Content c = new MailTemplates.Content(MailTemplates.Kind.ACTION, "Un document doit être renvoyé", "Action requise", "Un document doit être renvoyé",
                    "Bonjour " + u.getPrenom() + ", nous n’avons pas pu valider l’un de vos documents. Merci d’en envoyer un nouveau.",
                    List.of(new MailTemplates.Fact("Document", label), new MailTemplates.Fact("Statut", "Refusé"),
                            new MailTemplates.Fact("Motif", reason == null || reason.isBlank() ? "Non précisé" : reason)),
                    "Renvoyer mon document", webUrl + "/mes-documents", "Un document lisible, complet et en couleur est validé plus vite.", a.getName(), a.getAddress());
            send(u.getEmail(), "⚠️ Document à renvoyer : " + label, c);
        } catch (Exception e) { log.warn("E-mail client non envoyé : {}", e.getMessage()); }
    }

    /** Every day at 09:00 (server time): remind the clients who pick up tomorrow */
    @Scheduled(cron = "0 0 9 * * *")
    public void remindTomorrow() {
        reservations.findByStatutAndDateDebut("confirmee", LocalDate.now().plusDays(1))
                .forEach(r -> reservation(r.getId(), Type.REMINDER));
    }

    @Async
    public void contract(Long reservationId) {
        try {
            Reservation r = reservations.findById(reservationId).orElse(null);
            if (r == null) return;
            User u = users.findById(Long.valueOf(r.getUserId())).orElse(null);
            if (u == null || skip(u.getEmail())) return;
            Car c = cars.findById(r.getCarId()).orElse(null);
            String car = c == null ? "votre véhicule" : c.getMarque() + " " + c.getModele();
            AgencySettings a = agency.settings();
            byte[] pdf = contracts.pdfFor(reservationId);            // if it returns another type, use its bytes
            MailTemplates.Content content = new MailTemplates.Content(MailTemplates.Kind.CONFIRMED, "Votre contrat de location est prêt", "Contrat de location",
                    "Votre contrat, " + u.getPrenom(),
                    "Bonjour " + u.getPrenom() + ", vous trouverez ci-joint votre contrat de location signé. Conservez-le : il vous sera demandé à la remise des clés.",
                    List.of(new MailTemplates.Fact("Voiture", car), new MailTemplates.Fact("Réservation", "n°" + reservationId),
                            new MailTemplates.Fact("Période", r.getDateDebut() + " → " + r.getDateFin()),
                            new MailTemplates.Fact("Total", r.getPrixTotal() == null ? "-" : String.format("%.2f €", r.getPrixTotal()))),
                    "Voir ma réservation", webUrl + "/mes-reservations", "Le contrat PDF est joint à ce message.", a.getName(), a.getAddress());
            mailer.send(u.getEmail(), "📄 Votre contrat de location n°" + reservationId, MailTemplates.render(content),
                    notifications.inline(content.kind()), pdf, "contrat-" + reservationId + ".pdf");
        } catch (Exception e) { log.warn("Contrat non envoyé : {}", e.getMessage()); }
    }

    private boolean skip(String email) { return email == null || email.isBlank() || email.endsWith(".invalid"); }

    private void send(String to, String subject, MailTemplates.Content c) throws Exception {
        mailer.send(to, subject, MailTemplates.render(c), notifications.inline(c.kind()), null, null);
    }
}
