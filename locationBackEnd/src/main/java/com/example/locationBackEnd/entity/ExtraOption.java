package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import lombok.*;

@Entity
@Table(name = "extra_options")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExtraOption {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @NotBlank
    private String name;
    private String icon;
    String description;
    @Positive
    private double price;   // € per day
    private String category;          // EXTRA (default) or INSURANCE
    private Double franchise;         // INSURANCE only
    private boolean recommended;      // highlighted card

    public String getCategory() { return category == null ? "EXTRA" : category; }
}