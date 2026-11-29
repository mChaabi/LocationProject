package com.example.locationBackEnd.dto;

import java.util.List;

public record InspectionForm(Integer odometer, Integer fuelPercent, String notes, List<InspectionDto.DamageDto> damages) {}
