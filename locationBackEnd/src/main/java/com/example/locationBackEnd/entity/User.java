package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

@Entity
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Le nom est obligatoire")
    private String nom;

    @NotBlank(message = "Le prénom est obligatoire")
    private String prenom;

    @Column(unique = true, nullable = false)
    @NotBlank(message = "L'email est obligatoire")
    @Email(message = "Format d'email invalide")
    private String email;

    @NotBlank(message = "Le mot de passe est obligatoire")
    private String password; // Ajouté pour la sécurité (non présent dans l'interface front)

    @NotBlank(message = "Le téléphone est obligatoire")
    private String telephone;

    @Pattern(regexp = "admin|client|staff", message = "Le rôle doit être admin, client ou staff")
    private String role;

    @Column(columnDefinition = "TEXT") private String permissions;

    private String adresse;
    private String numeroPermis;
    private LocalDate dateNaissance;

    private LocalDateTime dateInscription;

    @PrePersist
    protected void onCreate() {
        this.dateInscription = LocalDateTime.now();
    }

    public List<String> permissionList() {
        return permissions == null || permissions.isBlank() ? List.of() : Arrays.asList(permissions.split(","));
    }
}
