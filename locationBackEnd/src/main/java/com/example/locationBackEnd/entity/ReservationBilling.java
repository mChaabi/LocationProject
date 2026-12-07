package com.example.locationBackEnd.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "reservation_billing")
@Getter
@Setter
@NoArgsConstructor
public class ReservationBilling {                       // optional per-reservation due date
    @Id
    private Long reservationId;
    private LocalDate dueDate;
}
