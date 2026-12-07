package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.Payment;
import com.example.locationBackEnd.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/payments")
@RequiredArgsConstructor
@PreAuthorize("@perms.can('MANAGE_PAYMENTS')")
public class PaymentController {
    private final PaymentService service;

    @GetMapping("/unpaid")
    public List<PaymentService.Debt> unpaid(@RequestParam(defaultValue = "ALL") String filter, @RequestParam(required = false) String q) { return service.debts(filter, q); }

    @GetMapping("/reservation/{id}")
    public PaymentService.Summary summary(@PathVariable Long id) { return service.summary(id); }

    @PostMapping("/reservation/{id}")
    public PaymentService.Summary add(@PathVariable Long id, @Valid @RequestBody PaymentService.PayRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.add(id, req, jwt.getClaimAsString("email"));
    }

    @PostMapping("/reservation/{id}/settle")
    public PaymentService.Summary settle(@PathVariable Long id, @RequestParam(required = false) Payment.Method method, @AuthenticationPrincipal Jwt jwt) {
        return service.settle(id, method == null ? Payment.Method.ESPECES : method, jwt.getClaimAsString("email"));
    }

    @PutMapping("/reservation/{id}/due-date")
    public PaymentService.Summary due(@PathVariable Long id, @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        service.setDue(id, date);
        return service.summary(id);
    }

    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) { service.delete(id); }
}
