package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.service.RentalService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/rentals")
@RequiredArgsConstructor
@PreAuthorize("@perms.can('MANAGE_RESERVATIONS')")
public class RentalController {
    private final RentalService service;
    @GetMapping("/ops") public RentalService.Ops ops() { return service.ops(); }
    @PostMapping("/{id}/return") public Map<String, Boolean> markReturned(@PathVariable Long id) { service.markReturned(id); return Map.of("ok", true); }
}