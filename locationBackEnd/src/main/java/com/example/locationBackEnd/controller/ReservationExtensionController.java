package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.service.ExtensionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/reservations/{id}/extend")
@RequiredArgsConstructor
@PreAuthorize("@perms.can('MANAGE_RESERVATIONS')")
public class ReservationExtensionController {
    private final ExtensionService service;

    @GetMapping("/quote")
    public ExtensionService.Quote quote(@PathVariable Long id, @RequestParam int days, @RequestParam(required = false) Double price) { return service.quote(id, days, price); }

    @PostMapping
    public ExtensionService.Quote extend(@PathVariable Long id, @Valid @RequestBody ExtensionService.ExtendRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.apply(id, req.days(), req.pricePerDay(), jwt.getClaimAsString("email"));
    }
}