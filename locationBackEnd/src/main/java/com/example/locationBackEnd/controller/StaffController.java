package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.repository.RefreshTokenRepository;
import com.example.locationBackEnd.repository.UserRepository;
import com.example.locationBackEnd.security.Perm;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/staff")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class StaffController {
    private final UserRepository users;
    private final BCryptPasswordEncoder encoder;
    private final RefreshTokenRepository refreshTokens;

    public record StaffRequest(@NotBlank String nom, @NotBlank String prenom, @Email @NotBlank String email,
                               @NotBlank @Size(min = 8, message = "8 caractères minimum") String password,
                               String telephone, List<String> permissions) {}
    public record StaffView(Long id, String nom, String prenom, String email, String telephone, List<String> permissions) {}

    @GetMapping
    public List<StaffView> list() { return users.findAll().stream().filter(u -> "staff".equals(u.getRole())).map(this::view).toList(); }

    @GetMapping("/permissions")
    public List<String> all() { return Arrays.stream(Perm.values()).map(Enum::name).toList(); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StaffView create(@Valid @RequestBody StaffRequest r) {
        if (users.existsByEmail(r.email())) throw new IllegalArgumentException("Cet e-mail est déjà utilisé");
        User u = User.builder().nom(r.nom().trim()).prenom(r.prenom().trim()).email(r.email().trim().toLowerCase())
                .password(encoder.encode(r.password())).telephone(r.telephone() == null || r.telephone().isBlank() ? "-" : r.telephone().trim())
                .role("staff").permissions(clean(r.permissions())).build();
        return view(users.save(u));
    }

    @PutMapping("/{id}/permissions")
    @Transactional
    public StaffView setPermissions(@PathVariable Long id, @RequestBody List<String> perms) {
        User u = users.findById(id).filter(x -> "staff".equals(x.getRole())).orElseThrow(() -> new EntityNotFoundException("Collaborateur introuvable"));
        u.setPermissions(clean(perms));
        refreshTokens.revokeAll(id);                    // new rights apply at the next login
        return view(users.save(u));
    }

    private String clean(List<String> p) {
        if (p == null) return null;
        Set<String> valid = Arrays.stream(Perm.values()).map(Enum::name).collect(Collectors.toSet());
        String r = p.stream().filter(valid::contains).distinct().collect(Collectors.joining(","));
        return r.isEmpty() ? null : r;
    }
    private StaffView view(User u) { return new StaffView(u.getId(), u.getNom(), u.getPrenom(), u.getEmail(), u.getTelephone(), u.permissionList()); }
}