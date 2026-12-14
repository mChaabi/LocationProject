package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.dto.ProfileRequest;
import com.example.locationBackEnd.dto.UserRequestDTO;
import com.example.locationBackEnd.dto.UserResponseDTO;
import com.example.locationBackEnd.security.Authz;
import com.example.locationBackEnd.service.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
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

    public record IdentityRequest(@NotBlank @Size(max = 60) String prenom, @NotBlank @Size(max = 60) String nom,
                                  @NotBlank @Pattern(regexp = "^\\+?[0-9 ]{8,16}$", message = "Téléphone invalide") String telephone) {}
    public record PasswordRequest(@NotBlank String current, @NotBlank @Size(min = 8, max = 72, message = "8 caractères minimum") String next) {}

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

    @PutMapping("/me/identity")
    public UserResponseDTO updateIdentity(@Valid @RequestBody IdentityRequest r, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireLogin(jwt);
        return userService.updateIdentity(Long.valueOf(jwt.getSubject()), r.prenom(), r.nom(), r.telephone());
    }

    @PostMapping("/me/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody PasswordRequest r, @AuthenticationPrincipal Jwt jwt) {
        Authz.requireLogin(jwt);
        userService.changePassword(Long.valueOf(jwt.getSubject()), r.current(), r.next());
        return ResponseEntity.noContent().build();
    }
}
