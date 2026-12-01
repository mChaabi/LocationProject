package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
@Getter
@Setter
@NoArgsConstructor
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private String type;                       // RESERVATION, DOCUMENT, STATE
    private String title;
    @Column(length = 500) private String body;
    private String link;                       // app address opened when clicked
    private LocalDateTime createdAt = LocalDateTime.now();
    private LocalDateTime readAt;
    private String emailStatus = "NONE";       // NONE, PENDING, SENT, FAILED, SKIPPED
    @Column(length = 300) private String emailError;
}
