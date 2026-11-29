package com.example.locationBackEnd.dto;

public record InspectionOverview(String token, InspectionDto departure, InspectionDto returned) {}
