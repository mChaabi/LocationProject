package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.dto.ProfileRequest;
import com.example.locationBackEnd.dto.UserRequestDTO;
import com.example.locationBackEnd.dto.UserResponseDTO;
import com.example.locationBackEnd.security.Authz;
import com.example.locationBackEnd.service.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;

@RestController @RequestMapping("/users") @RequiredArgsConstructor
public class UserController {
    private final UserService userService;

    @PostMapping("/register")
    public ResponseEntity<UserResponseDTO> register(@Valid @RequestBody UserRequestDTO dto) {
        return new ResponseEntity<>(userService.create(dto), HttpStatus.CREATED);
    }

    @GetMapping public ResponseEntity<List<UserResponseDTO>> all() { return ResponseEntity.ok(userService.findAll()); }

    @GetMapping("/{id}")
    public ResponseEntity<UserResponseDTO> byId(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireSelfOrAdmin(jwt, String.valueOf(id));
        return ResponseEntity.ok(userService.findById(id));
    }

    @PutMapping("/{id}/profile")
    public UserResponseDTO updateProfile(@PathVariable Long id, @Valid @RequestBody ProfileRequest r, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireSelfOrAdmin(jwt, String.valueOf(id));
        return userService.updateProfile(id, r);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) { userService.delete(id); return ResponseEntity.noContent().build(); }

    public record DeleteAccountRequest(@NotBlank String password) {}

    @PostMapping("/me/delete")
    public ResponseEntity<Void> deleteMe(@Valid @RequestBody DeleteAccountRequest r, @AuthenticationPrincipal Jwt jwt) throws IOException {
        Authz.requireLogin(jwt);
        userService.deleteAccount(Long.valueOf(jwt.getSubject()), r.password());
        return ResponseEntity.noContent().build();
    }
}
