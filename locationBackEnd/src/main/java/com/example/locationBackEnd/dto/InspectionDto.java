package com.example.locationBackEnd.dto;

import java.time.LocalDateTime;
import java.util.List;

public record InspectionDto(Long id, String type, String status, Integer odometer, Integer fuelPercent, String notes,
                            LocalDateTime finalizedAt, LocalDateTime acknowledgedAt, List<DamageDto> damages, List<MediaRef> media) {
    public record DamageDto(String zone, String description, String severity) {}
    public record MediaRef(String id, String tag, String kind, String contentType) {}   // tag = front, rear, video, extra…
}
