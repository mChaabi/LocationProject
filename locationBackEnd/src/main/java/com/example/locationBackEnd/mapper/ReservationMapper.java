package com.example.locationBackEnd.mapper;
import com.example.locationBackEnd.dto.ReservationRequest;
import com.example.locationBackEnd.dto.ReservationResponse;
import com.example.locationBackEnd.entity.Car;
import com.example.locationBackEnd.entity.Reservation;
import com.example.locationBackEnd.repository.CarRepository;
import com.example.locationBackEnd.repository.ReservationRepository;

import lombok.Data;
import org.springframework.stereotype.Component;


@Data
@Component
public class ReservationMapper {

    private final CarRepository cars;

    // Transforme le DTO reçu d'Angular en Entité pour la BDD
    public Reservation toEntity(ReservationRequest request) {
        return Reservation.builder()
                .carId(request.carId())
                .userId(request.userId())
                .dateDebut(request.dateDebut())
                .dateFin(request.dateFin())
                .statut("en_attente") // Statut par défaut à la création
                .build();
    }

    public ReservationResponse toResponse(Reservation entity) {
        Car car = cars.findById(entity.getCarId()).orElse(null);
        String name  = car == null ? "Voiture supprimée" : car.getMarque() + " " + car.getModele();
        String image = car == null ? null : car.getImageUrL();
        return new ReservationResponse(
                entity.getId(),
                entity.getUserId(),
                name,
                image,
                entity.getDateDebut(),
                entity.getDateFin(),
                entity.getPrixTotal(),
                entity.getRemise(),
                entity.getStatut(),
                entity.getInspectionToken(),
                entity.getExtras(),
                entity.getPromoCode()
        );
    }
}