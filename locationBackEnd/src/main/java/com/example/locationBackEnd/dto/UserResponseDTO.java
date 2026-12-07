package com.example.locationBackEnd.dto;

import java.time.LocalDateTime;
import java.util.List;

public record UserResponseDTO(
        Long id,
        String nom,
        String prenom,
        String email,
        String telephone,
        String role,
        LocalDateTime dateInscription,
        List<String>permissions
) {}