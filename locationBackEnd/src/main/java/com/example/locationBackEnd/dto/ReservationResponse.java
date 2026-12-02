package com.example.locationBackEnd.dto;

import java.time.LocalDate;

public record ReservationResponse(Long id, String userId,String carName, String carImage, LocalDate dateDebut,
                                  LocalDate dateFin, Double prixTotal, Double remise, String statut, String inspectionToken,String extras,String promoCode) {}
