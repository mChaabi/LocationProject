package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ProfileRequest;
import com.example.locationBackEnd.dto.UserRequestDTO;
import com.example.locationBackEnd.dto.UserResponseDTO;
import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.mapper.UserMapper;
import com.example.locationBackEnd.repository.UserRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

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
    public UserResponseDTO updateProfile(Long id, ProfileRequest r) {
        User u = userRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Utilisateur non trouvé"));
        if (r.dateNaissance().isAfter(LocalDate.now().minusYears(18))) throw new IllegalArgumentException("Le conducteur doit être majeur");
        u.setAdresse(r.adresse().trim());
        u.setNumeroPermis(r.numeroPermis().trim());
        u.setDateNaissance(r.dateNaissance());
        return userMapper.toResponse(userRepository.save(u));
    }
}
