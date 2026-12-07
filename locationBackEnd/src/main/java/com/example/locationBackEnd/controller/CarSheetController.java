package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.security.Authz;
import com.example.locationBackEnd.security.Perm;
import com.example.locationBackEnd.service.CarSheetService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class CarSheetController {
    private final CarSheetService service;

    @GetMapping("/cars/{id}/sheet")                       // public: specs and insurance level only
    public CarSheetService.Pub publicSheet(@PathVariable String id) { return service.publicView(id); }

    @PutMapping("/cars/{id}/sheet")
    public CarSheetService.Full save(@PathVariable String id, @Valid @RequestBody CarSheetService.Full body, @AuthenticationPrincipal Jwt jwt) {
        Authz.requirePermission(jwt, Perm.MANAGE_CARS);
        return service.save(id, body);
    }

    @GetMapping("/car-papers/{id}")                       // internal data lives under another path on purpose
    public CarSheetService.Full papers(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) { Authz.requirePermission(jwt, Perm.MANAGE_CARS); return service.fullView(id); }

    @GetMapping("/car-papers/alerts")
    public List<CarSheetService.Alert> alerts(@AuthenticationPrincipal Jwt jwt) { Authz.requirePermission(jwt, Perm.MANAGE_CARS); return service.alerts(); }
}
