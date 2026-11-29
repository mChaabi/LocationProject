package com.example.locationBackEnd.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record ContractView(
        String number, LocalDate date,
        Party agency, Party client,
        Vehicle vehicle, Rental rental, Pricing pricing,
        Driver driver, List<String> clauses, double deposit,
        boolean signed, LocalDateTime signedAt) {

    public record Party(String name, String address, String phone, String email, String extra) {}
    public record Vehicle(String name, String color, int year, String gearbox) {}
    public record Rental(LocalDate start, LocalDate end, long days, String extras) {}
    public record Pricing(double subtotal, double discount, double total, String promoCode) {}
    public record Driver(String address, String licenseNumber, LocalDate birthDate) {}
}