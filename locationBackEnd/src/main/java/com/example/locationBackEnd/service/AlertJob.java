package com.example.locationBackEnd.service;

import com.example.locationBackEnd.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

@Component
@RequiredArgsConstructor
public class AlertJob {
    private final RentalService rentals;
    private final CarSheetService sheets;
    private final ExpenseService expenses;
    private final PaymentService payments;
    private final NotificationService notifications;
    private final NotificationRepository repo;

    @Scheduled(cron = "0 0 8 * * *")
    public void run() {
        rentals.ops().returns().forEach(r -> {
            if ("LATE".equals(r.state())) push("ALERT", "Retour en retard : " + r.car(), r.client() + " · attendu le " + r.dateFin(), "/admin?tab=reservations&open=" + r.id());
            else if ("TODAY".equals(r.state())) push("ALERT", "Retour aujourd’hui : " + r.car(), r.client(), "/admin?tab=reservations&open=" + r.id());
        });
        sheets.alerts().forEach(a -> push("ALERT",
                (a.kind().equals("ASSURANCE") ? "Assurance " : "Visite technique ") + (a.daysLeft() < 0 ? "expirée : " : "à renouveler : ") + a.car(),
                a.daysLeft() < 0 ? "Expirée depuis " + (-a.daysLeft()) + " j" : "Dans " + a.daysLeft() + " j (" + a.date() + ")", "/admin?tab=fiches"));
        expenses.due().forEach(d -> push("ALERT", "Entretien " + d.category() + " : " + d.car(), d.reason(), "/admin?tab=depenses"));
        payments.debts("LATE", null).forEach(d -> push("ALERT", "Impayé en retard : " + d.client(), d.remaining() + " € · " + d.lateDays() + " j de retard", "/admin?tab=impayes"));
    }

    private void push(String type, String title, String body, String link) {
        if (!repo.existsByTypeAndTitleAndCreatedAtAfter(type, title, LocalDate.now().atStartOfDay()))
            notifications.publish(type, title, body, link, null);
    }
}
