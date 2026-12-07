package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
@Getter
@Setter
@NoArgsConstructor
public class Payment {
    public enum Method { ESPECES, CARTE, VIREMENT, CHEQUE, AUTRE }
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @NotNull
    private Long reservationId;
    @Positive
    private double amount;
    @Enumerated(EnumType.STRING) private Method method = Method.ESPECES;
    @NotNull private LocalDate paidOn = LocalDate.now();
    @Size(max = 300) private String note;
    private String recordedBy;                          // who entered it
    private LocalDateTime createdAt = LocalDateTime.now();
}
