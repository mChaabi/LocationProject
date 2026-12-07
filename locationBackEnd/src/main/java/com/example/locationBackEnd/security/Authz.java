package com.example.locationBackEnd.security;

import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.repository.ReservationRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Component
@RequiredArgsConstructor
public class Authz {
    private final ReservationRepository reservations;

    public static boolean isAdmin(Jwt j) { return j != null && "ADMIN".equals(j.getClaimAsString("role")); }
    public static String uid(Jwt j) { return j == null ? null : j.getSubject(); }

    public static void requireLogin(Jwt j) {
        if (j == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Connexion requise");
    }
    public static void requireAdmin(Jwt j) { requireLogin(j); if (!isAdmin(j)) throw new AccessDeniedException("Accès refusé"); }
    public static void requireSelfOrAdmin(Jwt j, String userId) {
        requireLogin(j);
        if (!has(j, Perm.MANAGE_RESERVATIONS, Perm.MANAGE_CONTRACTS) && !j.getSubject().equals(userId)) throw new AccessDeniedException("Accès refusé");
    }

    public void requireReservationAccess(Jwt j, Long id) {
        requireLogin(j);
        if (!has(j, Perm.MANAGE_RESERVATIONS, Perm.MANAGE_CONTRACTS) && !ownerOf(id).equals(j.getSubject())) throw new AccessDeniedException("Accès refusé");
    }
    public String ownerOf(Long reservationId) {
        return reservations.findById(reservationId).orElseThrow(() -> new EntityNotFoundException("Réservation introuvable")).getUserId();
    }

    public static boolean isStaff(Jwt j) { return j != null && "STAFF".equals(j.getClaimAsString("role")); }

    public static boolean has(Jwt j, Perm... wanted) {
        if (isAdmin(j)) return true;
        List<String> mine = isStaff(j) ? j.getClaimAsStringList("perms") : null;
        if (mine == null) return false;
        for (Perm p : wanted) if (mine.contains(p.name())) return true;
        return false;
    }
    public static void requirePermission(Jwt j, Perm... wanted) {
        requireLogin(j);
        if (!has(j, wanted)) throw new AccessDeniedException("Accès refusé");
    }

    public void requireRead(Jwt j, MediaFile.Owner type, String ownerId) {
        switch (type) {
            case CAR -> { }                                              // showcase photos are public
            case AGENCY -> requireAdmin(j);
            case USER -> requireSelfOrAdmin(j, ownerId);                 // licence and ID: the owner and the agency only
            case RESERVATION -> requireReservationAccess(j, Long.valueOf(ownerId));
        }
    }
    public void requireWrite(Jwt j, MediaFile.Owner type, String ownerId) {
        switch (type) {
            case USER -> requireSelfOrAdmin(j, ownerId);
            case CAR -> requirePermission(j, Perm.MANAGE_CARS);
            case RESERVATION -> requirePermission(j, Perm.MANAGE_RESERVATIONS);
            default -> requireAdmin(j);
        }
    }
}