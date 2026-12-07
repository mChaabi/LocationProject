package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "reservation_extensions")
@Getter
@Setter
@NoArgsConstructor
public class ReservationExtension {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private Long reservationId;
    private LocalDate oldEnd, newEnd;
    private int extraDays;
    private double extraPrice;
    private String recordedBy;
    private LocalDateTime createdAt = LocalDateTime.now();
}