package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.CarSheet;
import com.example.locationBackEnd.repository.CarSheetRepository;
import com.example.locationBackEnd.repository.ReservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class CarAvailabilityController {
    private final ReservationRepository reservations;
    private final CarSheetRepository sheets;

    public record Range(LocalDate start, LocalDate end) {}
    public record Availability(List<Range> booked, LocalDate insuranceUntil, LocalDate today) {}

    @GetMapping("/cars/{id}/availability")
    public Availability availability(@PathVariable String id) {
        LocalDate today = LocalDate.now();
        List<Range> booked = reservations.findByCarIdAndStatutNotAndDateFinGreaterThanEqual(id, "annulee", today).stream()
                .filter(r -> r.getReturnedAt() == null)                 // a car returned early is free again
                .map(r -> new Range(r.getDateDebut(), r.getDateFin()))
                .sorted(Comparator.comparing(Range::start)).toList();
        LocalDate until = sheets.findById(id).map(CarSheet::getAssuranceExpire).orElse(null);
        return new Availability(booked, until, today);
    }
}