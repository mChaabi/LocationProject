package com.example.locationBackEnd.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Max;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "car_sheets")
@Getter
@Setter
@NoArgsConstructor
public class CarSheet {
    @Id
    private String carId;
    private String carburant;
    private Integer places, portes, bagages, puissance;
    @Max(100000) private Integer kmInclus; // Update here too if present
    @Column(columnDefinition = "TEXT") private String description;
    @Column(columnDefinition = "TEXT") private String equipements;    // "Climatisation|GPS|…"
    // public insurance info
    private String typeAssurance;
    private Double franchise;
    private String immatriculation;
    private Integer kilometrage;
    // internal: never sent to clients
    private String assureur, numeroPolice;
    private LocalDate assuranceExpire, controleExpire;
}
