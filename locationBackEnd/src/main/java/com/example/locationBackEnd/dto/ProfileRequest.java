package com.example.locationBackEnd.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ProfileRequest(
        @NotBlank @Size(min = 6, max = 255) String adresse,
        @NotBlank @Size(min = 4, max = 40) String numeroPermis,
        @NotNull @Past LocalDate dateNaissance) {}
