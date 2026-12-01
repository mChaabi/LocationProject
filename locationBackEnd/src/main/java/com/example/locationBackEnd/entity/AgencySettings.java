package com.example.locationBackEnd.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "agency_settings")
@Getter
@Setter
@NoArgsConstructor
public class AgencySettings {
    @Id
    private Long id = 1L;
    private String name;
    private String address;
    private String phone;
    private String email;
    @Column(columnDefinition = "TEXT") private String legalInfo;   // registration numbers, etc.
    private String countryCode;                                    // for WhatsApp links, e.g. "33"
    private double deposit;
    private String notifyEmail;
    @Column(columnDefinition = "TEXT") private String terms;       // one clause per line
}
