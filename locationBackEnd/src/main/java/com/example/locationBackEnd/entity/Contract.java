package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "contracts")
@Getter
@Setter
@NoArgsConstructor
public class Contract {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(unique = true, nullable = false) private Long reservationId;
    private String number;
    private String driverAddress;
    private String licenseNumber;
    private LocalDate birthDate;
    private LocalDateTime signedAt;
    private String signerIp;
    @Column(length = 300) private String signerAgent;
    private String signatureMediaId;
    private String pdfMediaId;
    private String pdfSha256;
    @Column(unique = true) private String shareToken;
}