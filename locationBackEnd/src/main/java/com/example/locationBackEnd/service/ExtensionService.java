package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.CarSheet;
import com.example.locationBackEnd.entity.Reservation;
import com.example.locationBackEnd.entity.ReservationExtension;
import com.example.locationBackEnd.repository.CarSheetRepository;
import com.example.locationBackEnd.repository.ReservationExtensionRepository;
import com.example.locationBackEnd.repository.ReservationRepository;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

@Service
@RequiredArgsConstructor
public class ExtensionService {
    private final ReservationRepository reservations;
    private final ReservationExtensionRepository log;
    private final CarSheetRepository sheets;
    private final NotificationService notifications;

    public record Quote(Long reservationId, LocalDate currentEnd, LocalDate newEnd, int extraDays, double pricePerDay,
                        double extraPrice, double newTotal, boolean available, String reason) {}
    public record ExtendRequest(@Min(1) @Max(60) int days, @PositiveOrZero Double pricePerDay) {}

    public Quote quote(Long id, int days, Double pricePerDay) {
        if (days < 1 || days > 60) throw new IllegalArgumentException("Prolongation de 1 à 60 jours");
        Reservation r = reservations.findById(id).orElseThrow(() -> new EntityNotFoundException("Réservation introuvable"));
        if (!"confirmee".equals(r.getStatut())) throw new IllegalArgumentException("Seule une réservation confirmée peut être prolongée");
        if (r.getReturnedAt() != null) throw new IllegalArgumentException("Le véhicule a déjà été restitué");
        LocalDate end = r.getDateFin(), newEnd = end.plusDays(days);
        double total = r.getPrixTotal() == null ? 0 : r.getPrixTotal();
        long original = Math.max(1, ChronoUnit.DAYS.between(r.getDateDebut(), end));
        double rate = pricePerDay != null ? pricePerDay : round(total / original);
        String reason = null;
        if (reservations.overlapsOther(r.getCarId(), id, end, newEnd)) reason = "La voiture est déjà réservée sur cette période";
        else if (sheets.findById(r.getCarId()).map(CarSheet::getAssuranceExpire).filter(d -> d.isBefore(newEnd)).isPresent())
            reason = "L’assurance de la voiture expire avant la nouvelle date de retour";
        double extra = round(rate * days);
        return new Quote(id, end, newEnd, days, rate, extra, round(total + extra), reason == null, reason);
    }

    @Transactional
    public Quote apply(Long id, int days, Double pricePerDay, String by) {
        Quote q = quote(id, days, pricePerDay);
        if (!q.available()) throw new IllegalArgumentException(q.reason());
        Reservation r = reservations.findById(id).orElseThrow();
        ReservationExtension x = new ReservationExtension();
        x.setReservationId(id); x.setOldEnd(r.getDateFin()); x.setNewEnd(q.newEnd()); x.setExtraDays(days); x.setExtraPrice(q.extraPrice()); x.setRecordedBy(by);
        log.save(x);
        r.setDateFin(q.newEnd());
        r.setPrixTotal(q.newTotal());
        reservations.save(r);
        notifications.publish("EXTENSION", "Location prolongée : réservation " + id, "+" + days + " jour(s) · retour le " + q.newEnd() + " · +" + q.extraPrice() + " €",
                "/admin?tab=reservations&open=" + id, null);
        return q;
    }
    private static double round(double v) { return Math.round(v * 100) / 100.0; }
}
