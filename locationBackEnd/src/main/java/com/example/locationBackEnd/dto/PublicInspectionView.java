package com.example.locationBackEnd.dto;

import java.time.LocalDate;

public record PublicInspectionView(String agencyName, String carName, String carImage, String clientFirstName,
                                   LocalDate dateDebut, LocalDate dateFin, double deposit, InspectionDto departure, InspectionDto returned) {}