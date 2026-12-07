package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.*;
import com.example.locationBackEnd.repository.*;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PaymentService {
    private final PaymentRepository payments;
    private final ReservationBillingRepository billing;
    private final ReservationRepository reservations;
    private final UserRepository users;
    private final CarRepository cars;

    public record Debt(Long reservationId, String userId, String client, String phone, String email, String car,
                       LocalDate dateDebut, LocalDate dateFin, double total, double paid, double remaining,
                       LocalDate dueDate, boolean late, long lateDays, String paidStatus) {}
    public record Summary(Long reservationId, double total, double paid, double remaining, LocalDate dueDate, List<Payment> payments) {}
    public record PayRequest(@Positive double amount, Payment.Method method, LocalDate paidOn, @Size(max = 300) String note) {}

    /** filter: ALL, UNPAID (nothing paid), PARTIAL, LATE (past the due date) */
    public List<Debt> debts(String filter, String q) {
        Map<Long, Double> paid = new HashMap<>();
        for (Object[] row : payments.totals()) paid.put((Long) row[0], ((Number) row[1]).doubleValue());
        Map<Long, LocalDate> due = new HashMap<>();
        billing.findAll().forEach(b -> due.put(b.getReservationId(), b.getDueDate()));
        Map<String, User> byId = users.findAll().stream().collect(Collectors.toMap(u -> String.valueOf(u.getId()), u -> u));
        Map<String, String> names = cars.findAll().stream().collect(Collectors.toMap(Car::getId, c -> c.getMarque() + " " + c.getModele()));
        LocalDate today = LocalDate.now();
        String needle = q == null ? "" : q.trim().toLowerCase();
        List<Debt> out = new ArrayList<>();
        for (Reservation r : reservations.findAll()) {
            if ("annulee".equals(r.getStatut())) continue;
            double total = r.getPrixTotal() == null ? 0 : r.getPrixTotal();
            double p = paid.getOrDefault(r.getId(), 0.0);
            double rest = round(total - p);
            if (rest <= 0.009) continue;
            User u = byId.get(r.getUserId());
            String client = u == null ? "Client supprimé" : u.getPrenom() + " " + u.getNom();
            LocalDate dueDate = due.get(r.getId());
            if (dueDate == null) dueDate = r.getDateFin();
            boolean late = dueDate.isBefore(today);
            String status = p <= 0.009 ? "UNPAID" : "PARTIAL";
            if ("UNPAID".equalsIgnoreCase(filter) && !status.equals("UNPAID")) continue;
            if ("PARTIAL".equalsIgnoreCase(filter) && !status.equals("PARTIAL")) continue;
            if ("LATE".equalsIgnoreCase(filter) && !late) continue;
            String car = names.getOrDefault(r.getCarId(), "Voiture supprimée");
            if (!needle.isEmpty() && !(client + " " + car + " " + (u == null ? "" : u.getTelephone() + " " + u.getEmail())).toLowerCase().contains(needle)) continue;
            out.add(new Debt(r.getId(), r.getUserId(), client, u == null ? null : u.getTelephone(), u == null ? null : u.getEmail(), car,
                    r.getDateDebut(), r.getDateFin(), round(total), round(p), rest, dueDate, late,
                    late ? ChronoUnit.DAYS.between(dueDate, today) : 0, status));
        }
        out.sort(Comparator.comparing(Debt::dueDate));
        return out;
    }

    public Summary summary(Long id) {
        Reservation r = find(id);
        double total = r.getPrixTotal() == null ? 0 : r.getPrixTotal(), paid = payments.paid(id);
        LocalDate due = billing.findById(id).map(ReservationBilling::getDueDate).orElse(r.getDateFin());
        return new Summary(id, round(total), round(paid), Math.max(0, round(total - paid)), due, payments.findByReservationIdOrderByPaidOnDescIdDesc(id));
    }

    @Transactional
    public Summary add(Long id, PayRequest req, String by) {
        Reservation r = find(id);
        if ("annulee".equals(r.getStatut())) throw new IllegalArgumentException("Cette réservation est annulée");
        double rest = round((r.getPrixTotal() == null ? 0 : r.getPrixTotal()) - payments.paid(id));
        if (req.amount() > rest + 0.009) throw new IllegalArgumentException("Le montant dépasse le reste à payer (" + rest + ")");
        Payment p = new Payment();
        p.setReservationId(id); p.setAmount(round(req.amount()));
        p.setMethod(req.method() == null ? Payment.Method.ESPECES : req.method());
        p.setPaidOn(req.paidOn() == null ? LocalDate.now() : req.paidOn());
        p.setNote(req.note()); p.setRecordedBy(by);
        payments.save(p);
        return summary(id);
    }

    @Transactional
    public Summary settle(Long id, Payment.Method method, String by) {
        double rest = summary(id).remaining();
        return rest <= 0.009 ? summary(id) : add(id, new PayRequest(rest, method, LocalDate.now(), "Solde"), by);
    }

    @Transactional
    public void setDue(Long id, LocalDate date) {
        find(id);
        ReservationBilling b = billing.findById(id).orElseGet(() -> { ReservationBilling n = new ReservationBilling(); n.setReservationId(id); return n; });
        b.setDueDate(date);
        billing.save(b);
    }

    public void delete(Long paymentId) { payments.deleteById(paymentId); }

    private Reservation find(Long id) { return reservations.findById(id).orElseThrow(() -> new EntityNotFoundException("Réservation introuvable")); }
    private static double round(double v) { return Math.round(v * 100) / 100.0; }
}
