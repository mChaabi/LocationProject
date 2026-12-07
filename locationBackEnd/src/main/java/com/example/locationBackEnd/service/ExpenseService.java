package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.Car;
import com.example.locationBackEnd.entity.Expense;
import com.example.locationBackEnd.repository.CarRepository;
import com.example.locationBackEnd.repository.ExpenseRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ExpenseService {
    private final ExpenseRepository repo;
    private final CarRepository cars;

    public record View(Long id, String carId, String car, Expense.Category category, double amount, LocalDate date, Integer mileage,
                       String provider, String notes, Integer nextDueKm, LocalDate nextDueDate) {}
    public record Totals(double total, int count, Map<String, Double> byCategory) {}
    public record Result(List<View> items, Totals totals) {}
    public record Due(String carId, String car, Expense.Category category, String level, String reason,
                      LocalDate dueDate, Integer dueKm, Integer currentKm) {}

    public Result list(LocalDate from, LocalDate to, String carId, Expense.Category category) {
        Map<String, String> names = names();
        List<View> items = repo.findByDateBetweenOrderByDateDescIdDesc(from, to).stream()
                .filter(e -> carId == null || carId.isBlank() || e.getCarId().equals(carId))
                .filter(e -> category == null || e.getCategory() == category)
                .map(e -> view(e, names)).toList();
        Map<String, Double> by = new TreeMap<>();
        items.forEach(v -> by.merge(v.category().name(), v.amount(), Double::sum));
        return new Result(items, new Totals(round(items.stream().mapToDouble(View::amount).sum()), items.size(), by));
    }

    @Transactional
    public View save(Long id, Expense in) {
        if (!cars.existsById(in.getCarId())) throw new EntityNotFoundException("Voiture introuvable");
        Expense e = id == null ? new Expense() : repo.findById(id).orElseThrow(() -> new EntityNotFoundException("Dépense introuvable"));
        e.setCarId(in.getCarId()); e.setCategory(in.getCategory()); e.setAmount(in.getAmount()); e.setDate(in.getDate());
        e.setMileage(in.getMileage()); e.setProvider(blank(in.getProvider())); e.setNotes(blank(in.getNotes()));
        e.setNextDueKm(in.getNextDueKm()); e.setNextDueDate(in.getNextDueDate());
        return view(repo.save(e), names());
    }

    public void delete(Long id) { repo.deleteById(id); }

    /** The latest entry of each (car, category) defines its next service; flag the ones late or due soon */
    public List<Due> due() {
        LocalDate today = LocalDate.now();
        Map<String, String> names = names();
        Map<String, Expense> latest = new HashMap<>();
        for (Expense e : repo.findAll()) {
            if (e.getNextDueKm() == null && e.getNextDueDate() == null) continue;
            String key = e.getCarId() + "|" + e.getCategory();
            Expense old = latest.get(key);
            if (old == null || e.getDate().isAfter(old.getDate()) || (e.getDate().equals(old.getDate()) && e.getId() > old.getId())) latest.put(key, e);
        }
        List<Due> out = new ArrayList<>();
        for (Expense e : latest.values()) {
            String car = names.get(e.getCarId());
            if (car == null) continue;
            Integer km = repo.maxMileage(e.getCarId());
            String level = null, reason = null;
            if (e.getNextDueDate() != null) {
                long d = ChronoUnit.DAYS.between(today, e.getNextDueDate());
                if (d < 0) { level = "LATE"; reason = "En retard de " + (-d) + " j"; }
                else if (d <= 30) { level = "SOON"; reason = "Dans " + d + " j"; }
            }
            if (e.getNextDueKm() != null && km != null) {
                int left = e.getNextDueKm() - km;
                if (left <= 0) { level = "LATE"; reason = "Dépassé de " + (-left) + " km"; }
                else if (left <= 1000 && !"LATE".equals(level)) { level = "SOON"; reason = "Dans " + left + " km"; }
            }
            if (level != null) out.add(new Due(e.getCarId(), car, e.getCategory(), level, reason, e.getNextDueDate(), e.getNextDueKm(), km));
        }
        out.sort(Comparator.comparing((Due d) -> !"LATE".equals(d.level())).thenComparing(Due::dueDate, Comparator.nullsLast(Comparator.naturalOrder())));
        return out;
    }

    private Map<String, String> names() { return cars.findAll().stream().collect(Collectors.toMap(Car::getId, c -> c.getMarque() + " " + c.getModele())); }
    private View view(Expense e, Map<String, String> names) {
        return new View(e.getId(), e.getCarId(), names.getOrDefault(e.getCarId(), "Voiture supprimée"), e.getCategory(), e.getAmount(), e.getDate(),
                e.getMileage(), e.getProvider(), e.getNotes(), e.getNextDueKm(), e.getNextDueDate());
    }
    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static double round(double v) { return Math.round(v * 100) / 100.0; }
}
