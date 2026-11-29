package com.example.locationBackEnd.repository;

import com.example.locationBackEnd.entity.Inspection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface InspectionRepository extends JpaRepository<Inspection, Long> {
    Optional<Inspection> findByReservationIdAndType(Long reservationId, Inspection.Type type);
    boolean existsByReservationIdAndStatus(Long reservationId, Inspection.Status status);
}
