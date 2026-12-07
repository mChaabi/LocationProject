package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.Car;
import com.example.locationBackEnd.entity.Reservation;
import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.repository.CarRepository;
import com.example.locationBackEnd.repository.ReservationRepository;
import com.example.locationBackEnd.repository.UserRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RentalService {
    private final ReservationRepository reservations;
    private final UserRepository users;
    private final CarRepository cars;

    public record Rental(Long id, String carId, String car, String client, String phone, LocalDate dateDebut, LocalDate dateFin, String state, long daysLeft) {}
    public record Ops(List<Rental> returns, List<Rental> departures) {}

    /** returns: LATE, TODAY, ONGOING · departures: DEPARTURE_TODAY, UPCOMING (next 2 days) */
    public Ops ops() {
        LocalDate today = LocalDate.now();
        Map<String, User> byId = users.findAll().stream().collect(Collectors.toMap(u -> String.valueOf(u.getId()), u -> u));
        Map<String, String> names = cars.findAll().stream().collect(Collectors.toMap(Car::getId, c -> c.getMarque() + " " + c.getModele()));
        List<Rental> returns = new ArrayList<>(), departures = new ArrayList<>();
        for (Reservation r : reservations.findByStatut("confirmee")) {
            if (r.getReturnedAt() != null) continue;
            long left = ChronoUnit.DAYS.between(today, r.getDateFin());
            if (!r.getDateDebut().isAfter(today)) returns.add(rental(r, left < 0 ? "LATE" : left == 0 ? "TODAY" : "ONGOING", left, byId, names));
            long toStart = ChronoUnit.DAYS.between(today, r.getDateDebut());
            if (toStart >= 0 && toStart <= 2) departures.add(rental(r, toStart == 0 ? "DEPARTURE_TODAY" : "UPCOMING", toStart, byId, names));
        }
        returns.sort(Comparator.comparingLong(Rental::daysLeft));
        departures.sort(Comparator.comparing(Rental::dateDebut));
        return new Ops(returns, departures);
    }

    @Transactional
    public void markReturned(Long id) {
        Reservation r = reservations.findById(id).orElseThrow(() -> new EntityNotFoundException("Réservation introuvable"));
        if (!"confirmee".equals(r.getStatut())) throw new IllegalArgumentException("Réservation non confirmée");
        if (r.getReturnedAt() != null) throw new IllegalArgumentException("Déjà restituée");
        r.setReturnedAt(LocalDateTime.now());
    }

    private Rental rental(Reservation r, String state, long days, Map<String, User> byId, Map<String, String> names) {
        User u = byId.get(r.getUserId());
        return new Rental(r.getId(), r.getCarId(), names.getOrDefault(r.getCarId(), "Voiture supprimée"), u == null ? "Client supprimé" : u.getPrenom() + " " + u.getNom(),
                u == null ? null : u.getTelephone(), r.getDateDebut(), r.getDateFin(), state, days);
    }
}


