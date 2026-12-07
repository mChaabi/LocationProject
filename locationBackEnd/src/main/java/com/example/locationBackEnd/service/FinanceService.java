package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.Car;
import com.example.locationBackEnd.entity.Expense;
import com.example.locationBackEnd.entity.Payment;
import com.example.locationBackEnd.entity.Reservation;
import com.example.locationBackEnd.repository.CarRepository;
import com.example.locationBackEnd.repository.ExpenseRepository;
import com.example.locationBackEnd.repository.PaymentRepository;
import com.example.locationBackEnd.repository.ReservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FinanceService {
    private final ReservationRepository reservations;
    private final PaymentRepository payments;
    private final ExpenseRepository expenses;
    private final CarRepository cars;

    public record Month(String month, double collected, double expenses) {}
    public record TopCar(String carId, String car, double billed, int rentals) {}
    public record Summary(LocalDate from, LocalDate to, double billed, double collected, double outstanding, double expenses, double net,
                          double occupancyRate, List<Month> months, List<TopCar> topCars, Map<String, Double> expenseByCategory) {}

    public Summary summary(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) throw new IllegalArgumentException("Période invalide");
        if (ChronoUnit.DAYS.between(from, to) > 731) throw new IllegalArgumentException("Période limitée à 2 ans");
        Map<Long, Double> paidAll = new HashMap<>();
        for (Object[] row : payments.totals()) paidAll.put((Long) row[0], ((Number) row[1]).doubleValue());
        Map<String, String> names = cars.findAll().stream().collect(Collectors.toMap(Car::getId, c -> c.getMarque() + " " + c.getModele()));

        long rangeDays = ChronoUnit.DAYS.between(from, to) + 1;
        double billed = 0, outstanding = 0, rentedNights = 0;
        Map<String, double[]> perCar = new HashMap<>();                       // [billed, rentals]
        for (Reservation r : reservations.findAll()) {
            if ("annulee".equals(r.getStatut())) continue;
            double total = r.getPrixTotal() == null ? 0 : r.getPrixTotal();
            LocalDate s = r.getDateDebut().isAfter(from) ? r.getDateDebut() : from;
            LocalDate e = r.getDateFin().isBefore(to.plusDays(1)) ? r.getDateFin() : to.plusDays(1);
            rentedNights += Math.max(0, ChronoUnit.DAYS.between(s, e));
            if (!r.getDateDebut().isBefore(from) && !r.getDateDebut().isAfter(to)) {
                billed += total;
                outstanding += Math.max(0, total - paidAll.getOrDefault(r.getId(), 0.0));
                double[] c = perCar.computeIfAbsent(r.getCarId(), k -> new double[2]);
                c[0] += total; c[1]++;
            }
        }
        List<Payment> pays = payments.findByPaidOnBetween(from, to);
        List<Expense> exps = expenses.findByDateBetweenOrderByDateDescIdDesc(from, to);
        double collected = pays.stream().mapToDouble(Payment::getAmount).sum();
        double spent = exps.stream().mapToDouble(Expense::getAmount).sum();

        Map<String, Double> byCat = new TreeMap<>();
        exps.forEach(x -> byCat.merge(x.getCategory().name(), x.getAmount(), Double::sum));

        List<Month> months = new ArrayList<>();
        for (YearMonth m = YearMonth.from(from); !m.isAfter(YearMonth.from(to)); m = m.plusMonths(1)) {
            YearMonth cur = m;
            months.add(new Month(cur.toString(),
                    round(pays.stream().filter(p -> YearMonth.from(p.getPaidOn()).equals(cur)).mapToDouble(Payment::getAmount).sum()),
                    round(exps.stream().filter(x -> YearMonth.from(x.getDate()).equals(cur)).mapToDouble(Expense::getAmount).sum())));
        }
        List<TopCar> top = perCar.entrySet().stream()
                .map(en -> new TopCar(en.getKey(), names.getOrDefault(en.getKey(), "Voiture supprimée"), round(en.getValue()[0]), (int) en.getValue()[1]))
                .sorted(Comparator.comparingDouble(TopCar::billed).reversed()).limit(5).toList();

        long fleet = cars.count();
        double occupancy = fleet == 0 ? 0 : Math.min(100, Math.round(1000.0 * rentedNights / (fleet * rangeDays)) / 10.0);
        return new Summary(from, to, round(billed), round(collected), round(outstanding), round(spent), round(collected - spent), occupancy, months, top, byCat);
    }
    private static double round(double v) { return Math.round(v * 100) / 100.0; }
}


