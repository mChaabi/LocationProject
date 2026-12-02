package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.dto.UserResponseDTO;
import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.mapper.UserMapper;
import com.example.locationBackEnd.repository.UserRepository;
import com.example.locationBackEnd.security.Authz;
import com.example.locationBackEnd.security.LoginThrottle;
import com.example.locationBackEnd.service.TokenService;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/auth") @RequiredArgsConstructor
public class AuthController {
    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}
    public record RefreshRequest(@NotBlank String refreshToken) {}

    private final UserRepository users;
    private final UserMapper mapper;
    private final TokenService tokens;
    private final BCryptPasswordEncoder encoder;
    private final LoginThrottle throttle;

    @PostMapping("/login")
    public TokenService.AuthResponse login(@Valid @RequestBody LoginRequest r) {
        String key = r.email().trim().toLowerCase();
        throttle.check(key);
        User u = users.findByEmail(r.email().trim()).filter(x -> encoder.matches(r.password(), x.getPassword())).orElse(null);
        if (u == null) {
            throttle.fail(key);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email ou mot de passe incorrect");
        }
        throttle.success(key);
        return tokens.issue(u);
    }

    @PostMapping("/refresh")
    public TokenService.AuthResponse refresh(@Valid @RequestBody RefreshRequest r) { return tokens.refresh(r.refreshToken()); }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody RefreshRequest r) { tokens.revoke(r.refreshToken()); return ResponseEntity.noContent().build(); }

    @GetMapping("/me")
    public UserResponseDTO me(@AuthenticationPrincipal Jwt jwt) {
        Authz.requireLogin(jwt);
        return users.findById(Long.valueOf(jwt.getSubject())).map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Utilisateur introuvable"));
    }
}