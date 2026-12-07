package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "expenses")
@Getter
@Setter
@NoArgsConstructor
public class Expense {
    public enum Category { VIDANGE, FILTRES, PNEUS, ASSURANCE, VISITE_TECHNIQUE, REPARATION, LAVAGE, CARBURANT, CREDIT, AUTRE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @NotBlank
    private String carId;
    @NotNull
    @Enumerated(EnumType.STRING) private Category category;
    @Positive
    private double amount;
    @NotNull private LocalDate date;
    @PositiveOrZero
    private Integer mileage;              // km when the job was done
    @Size(max = 120) private String provider;             // garage or supplier
    @Size(max = 1000) @Column(length = 1000) private String notes;
    @PositiveOrZero private Integer nextDueKm;            // next service by mileage...
    private LocalDate nextDueDate;                        // ...or by date
    private LocalDateTime createdAt = LocalDateTime.now();
}
