package com.example.locationBackEnd.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "inspections")
@Getter
@Setter
@NoArgsConstructor
public class Inspection {
    public enum Type { DEPARTURE, RETURN }
    public enum Status { DRAFT, FINALIZED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private Long reservationId;
    @Enumerated(EnumType.STRING) private Type type;
    @Enumerated(EnumType.STRING) private Status status = Status.DRAFT;
    private Integer odometer;
    private Integer fuelPercent;
    @Column(columnDefinition = "TEXT") private String notes;
    private LocalDateTime finalizedAt;
    private LocalDateTime acknowledgedAt;
    private String acknowledgedIp;
    @Column(length = 300) private String acknowledgedAgent;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "inspection_damages", joinColumns = @JoinColumn(name = "inspection_id"))
    private List<Damage> damages = new ArrayList<>();

    @Embeddable @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class Damage {
        @Column(length = 20) private String zone;
        @Column(length = 500) private String description;
        @Column(length = 10) private String severity;
    }
}
