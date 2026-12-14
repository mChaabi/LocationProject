package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ProfileRequest;
import com.example.locationBackEnd.dto.UserRequestDTO;
import com.example.locationBackEnd.dto.UserResponseDTO;
import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.mapper.UserMapper;
import com.example.locationBackEnd.repository.MediaFileRepository;
import com.example.locationBackEnd.repository.RefreshTokenRepository;
import com.example.locationBackEnd.repository.ReservationRepository;
import com.example.locationBackEnd.repository.UserRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final RefreshTokenRepository refreshTokens;
    private final ReservationRepository reservations;
    private final MediaFileRepository media;
    private final FileStorageService storage;

    @Transactional
    public UserResponseDTO create(UserRequestDTO dto) {
        if (userRepository.existsByEmail(dto.email())) {
            throw new RuntimeException("Cet email est déjà utilisé.");
        }

        User user = userMapper.toEntity(dto); // or: User user = new User();
        user.setEmail(dto.email());
        user.setPassword(passwordEncoder.encode(dto.password())); // check your entity/DTO field names
        user.setRole("client"); // or Role enum if your User.role is an Enum

        User savedUser = userRepository.save(user);
        return userMapper.toResponse(savedUser);
    }

    // --- FIND ALL ---
    public List<UserResponseDTO> findAll() {
        return userRepository.findAll().stream()
                .map(userMapper::toResponse)
                .toList();
    }

    // --- FIND BY ID ---
    public UserResponseDTO findById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
        return userMapper.toResponse(user);
    }

    // --- DELETE ---
    @Transactional
    public void delete(Long id) {
        if (!userRepository.existsById(id)) {
            throw new RuntimeException("Impossible de supprimer : Utilisateur inexistant");
        }
        userRepository.deleteById(id);
    }


    @Transactional
    public void deleteAccount(Long id, String password) throws IOException {
        User u = userRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Utilisateur non trouvé"));
        if (!passwordEncoder.matches(password, u.getPassword())) throw new IllegalArgumentException("Mot de passe incorrect");
        if ("admin".equalsIgnoreCase(u.getRole())) throw new IllegalArgumentException("Un compte administrateur ne peut pas être supprimé ici");
        boolean active = reservations.findByUserId(String.valueOf(id)).stream()
                .anyMatch(r -> !"annulee".equals(r.getStatut()) && !r.getDateFin().isBefore(LocalDate.now()));
        if (active) throw new IllegalArgumentException("Vous avez une réservation en cours ou à venir : annulez-la avant de supprimer votre compte");

        for (MediaFile f : media.findByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(MediaFile.Owner.USER, String.valueOf(id))) storage.delete(f);
        refreshTokens.revokeAll(id);

        u.setNom("Compte"); u.setPrenom("supprimé");
        u.setEmail("deleted-" + id + "@deleted.invalid");
        u.setTelephone("-"); u.setAdresse(null); u.setNumeroPermis(null); u.setDateNaissance(null);
        u.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
        userRepository.save(u);
    }

    @Transactional
    public UserResponseDTO updateIdentity(Long id, String prenom, String nom, String tel) {
        User u = userRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Utilisateur non trouvé"));
        u.setPrenom(prenom.trim()); u.setNom(nom.trim()); u.setTelephone(tel.trim());
        return userMapper.toResponse(userRepository.save(u));
    }

    @Transactional
    public void changePassword(Long id, String current, String next) {
        User u = userRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Utilisateur non trouvé"));
        if (!passwordEncoder.matches(current, u.getPassword())) throw new IllegalArgumentException("Mot de passe actuel incorrect");
        if (passwordEncoder.matches(next, u.getPassword())) throw new IllegalArgumentException("Le nouveau mot de passe doit être différent");
        u.setPassword(passwordEncoder.encode(next));
        userRepository.save(u);
        refreshTokens.revokeAll(id);          // closes the sessions on every device
    }

    @Transactional
    public UserResponseDTO updateProfile(Long id, ProfileRequest r) {
        User u = userRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Utilisateur non trouvé"));
        if (r.dateNaissance().isAfter(LocalDate.now().minusYears(18))) throw new IllegalArgumentException("Le conducteur doit être majeur");
        u.setAdresse(r.adresse().trim());
        u.setNumeroPermis(r.numeroPermis().trim());
        u.setDateNaissance(r.dateNaissance());
        return userMapper.toResponse(userRepository.save(u));
    }
}
