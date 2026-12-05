package com.example.locationBackEnd.controller;
import com.example.locationBackEnd.dto.ReservationRequest;
import com.example.locationBackEnd.dto.ReservationResponse;
import com.example.locationBackEnd.security.Authz;
import com.example.locationBackEnd.service.ClientMailService;
import com.example.locationBackEnd.service.PricingService;
import com.example.locationBackEnd.service.ReservationService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController @RequestMapping("/reservations") @RequiredArgsConstructor
public class ReservationController {
    private final ReservationService reservationService;
    private final PricingService pricingService;
    private final ClientMailService clientMails;

    @PostMapping("/create")
    public ResponseEntity<Map<String, Object>> create(@Valid @RequestBody ReservationRequest req, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireLogin(jwt);
        // the client can never book in somebody else's name: the user comes from the token
        ReservationRequest own = new ReservationRequest(req.carId(), jwt.getSubject(), req.dateDebut(), req.dateFin(), req.optionIds(), req.promoCode());
        return new ResponseEntity<>(Map.of("data", reservationService.create(own)), HttpStatus.CREATED);
    }

    @GetMapping("/quote")
    public PricingService.Quote quote(@RequestParam String carId,
                                      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate debut,
                                      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fin,
                                      @RequestParam(required = false) List<Long> optionIds, @RequestParam(required = false) String promo,
                                      @AuthenticationPrincipal Jwt jwt) {
        return pricingService.quote(carId, Authz.uid(jwt), debut, fin, optionIds, promo);
    }

    @GetMapping("/loyalty/{userId}")
    public PricingService.Loyalty loyalty(@PathVariable String userId, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireSelfOrAdmin(jwt, userId);
        return pricingService.loyalty(userId);
    }

    @GetMapping public List<ReservationResponse> all() { return reservationService.findAll(); }

    @GetMapping("/user/{userId}")
    public List<ReservationResponse> byUser(@PathVariable String userId, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireSelfOrAdmin(jwt, userId);
        return reservationService.findByUserId(userId);
    }

    @GetMapping("/{id}")
    public ReservationResponse byId(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        ReservationResponse r = reservationService.findById(id);
        Authz.requireSelfOrAdmin(jwt, r.userId());
        return r;
    }

    @PutMapping("/{id}/status")
    public ReservationResponse status(@PathVariable Long id, @RequestParam String value) {
        ReservationResponse res = reservationService.updateStatus(id, value);
        if ("confirmee".equals(value)) clientMails.reservation(id, ClientMailService.Type.ACCEPTED);
        else if ("annulee".equals(value)) clientMails.reservation(id, ClientMailService.Type.CANCELLED);
        return res;
    }

    @PutMapping("/{id}/cancel")
    public ReservationResponse cancel(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireLogin(jwt);
        ReservationResponse res = reservationService.cancel(id, jwt.getSubject());
        clientMails.reservation(id, ClientMailService.Type.CANCELLED);
        return res;
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) { reservationService.delete(id); return ResponseEntity.noContent().build(); }
}