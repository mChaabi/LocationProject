package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.InspectionDto;
import com.example.locationBackEnd.dto.InspectionForm;
import com.example.locationBackEnd.dto.InspectionOverview;
import com.example.locationBackEnd.dto.PublicInspectionView;
import com.example.locationBackEnd.entity.*;
import com.example.locationBackEnd.repository.*;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InspectionService {

    private static final List<String> SLOTS = List.of("front", "rear", "left", "right", "interior", "dashboard");
    private static final Map<String, String> LABELS = Map.of(
            "front", "la photo avant", "rear", "la photo arrière", "left", "la photo du côté gauche",
            "right", "la photo du côté droit", "interior", "la photo de l’intérieur", "dashboard", "la photo du tableau de bord");
    private static final Set<String> ZONES = Set.of("front", "rear", "left", "right", "roof", "wheels", "interior");
    private static final Set<String> SEVERITIES = Set.of("LIGHT", "MEDIUM", "HIGH");

    private final InspectionRepository inspections;
    private final ReservationRepository reservations;
    private final CarRepository cars;
    private final UserRepository users;
    private final MediaFileRepository media;
    private final AgencyService agency;
    private final NotificationService notifications;

    /** Both inspections of a reservation. The departure draft is created on first use. */
    @Transactional
    public InspectionOverview overview(Long resId) {
        Reservation r = withToken(reservation(resId));
        Inspection dep = draft(resId, Inspection.Type.DEPARTURE);
        Inspection ret = dep.getStatus() == Inspection.Status.FINALIZED
                ? draft(resId, Inspection.Type.RETURN)
                : inspections.findByReservationIdAndType(resId, Inspection.Type.RETURN).orElse(null);
        return new InspectionOverview(r.getInspectionToken(), toDto(dep), ret == null ? null : toDto(ret));
    }

    @Transactional
    public InspectionDto save(Long resId, Inspection.Type type, InspectionForm f) {
        Reservation r = reservation(resId);
        if ("annulee".equals(r.getStatut())) throw bad("Réservation annulée");
        if (type == Inspection.Type.RETURN) requireFinalized(resId, Inspection.Type.DEPARTURE, "Finalisez d’abord l’état des lieux de départ");
        Inspection i = draft(resId, type);
        if (i.getStatus() == Inspection.Status.FINALIZED) throw bad("L’état des lieux est finalisé : il ne peut plus être modifié");
        if (f.odometer() != null && f.odometer() < 0) throw bad("Kilométrage invalide");
        if (f.fuelPercent() != null && (f.fuelPercent() < 0 || f.fuelPercent() > 100)) throw bad("Niveau de carburant invalide");

        i.setOdometer(f.odometer());
        i.setFuelPercent(f.fuelPercent());
        i.setNotes(f.notes() == null || f.notes().isBlank() ? null : f.notes().trim());
        i.getDamages().clear();
        if (f.damages() != null) for (InspectionDto.DamageDto d : f.damages()) {
            if (!ZONES.contains(d.zone()) || !SEVERITIES.contains(d.severity()) || d.description() == null || d.description().isBlank())
                throw bad("Dommage invalide");
            i.getDamages().add(new Inspection.Damage(d.zone(), d.description().trim(), d.severity()));
        }
        withToken(r);
        return toDto(inspections.save(i));
    }

    @Transactional
    public InspectionDto complete(Long resId, Inspection.Type type) {
        Inspection i = draft(resId, type);
        if (i.getStatus() == Inspection.Status.FINALIZED) throw bad("Déjà finalisé");
        Set<String> tags = tags(resId, type);
        List<String> missing = new ArrayList<>();
        for (String s : SLOTS) if (!tags.contains(s)) missing.add(LABELS.get(s));
        if (type == Inspection.Type.DEPARTURE && !tags.contains("video")) missing.add("la vidéo");
        if (i.getOdometer() == null) missing.add("le kilométrage");
        if (i.getFuelPercent() == null) missing.add("le niveau de carburant");
        if (!missing.isEmpty()) throw bad("Il manque : " + String.join(", ", missing));
        if (type == Inspection.Type.RETURN) {
            Inspection dep = draft(resId, Inspection.Type.DEPARTURE);
            if (i.getOdometer() < dep.getOdometer()) throw bad("Le kilométrage de retour est inférieur à celui du départ");
        }
        i.setStatus(Inspection.Status.FINALIZED);
        i.setFinalizedAt(LocalDateTime.now());
        return toDto(inspections.save(i));
    }

    /** Photos and videos can only change while the inspection is a draft */
    public void requireEditable(Long resId, String type) {
        reservation(resId);
        inspections.findByReservationIdAndType(resId, Inspection.Type.valueOf(type)).ifPresent(i -> {
            if (i.getStatus() == Inspection.Status.FINALIZED) throw bad("L’état des lieux est finalisé : il ne peut plus être modifié");
        });
    }

    // ---- public side: the client opens the secret link -------------------------------------

    @Transactional(readOnly = true)
    public PublicInspectionView publicView(String token) {
        Reservation r = byToken(token);
        Car car = cars.findById(r.getCarId()).orElseThrow(() -> new EntityNotFoundException("Voiture introuvable"));
        User u = users.findById(Long.valueOf(r.getUserId())).orElseThrow(() -> new EntityNotFoundException("Client introuvable"));
        AgencySettings a = agency.settings();
        InspectionDto dep = finalized(r.getId(), Inspection.Type.DEPARTURE), ret = finalized(r.getId(), Inspection.Type.RETURN);
        if (dep == null && ret == null) throw new EntityNotFoundException("Aucun état des lieux disponible");
        return new PublicInspectionView(a.getName(), car.getMarque() + " " + car.getModele(), car.getImageUrL(),
                u.getPrenom(), r.getDateDebut(), r.getDateFin(), a.getDeposit(), dep, ret);
    }

    /** Only photos and videos of a FINALIZED inspection of this reservation are served */
    public MediaFile publicMedia(String token, String mediaId) {
        Reservation r = byToken(token);
        MediaFile f = media.findById(mediaId).orElseThrow(() -> new EntityNotFoundException("Fichier introuvable"));
        boolean ok = f.getOwnerType() == MediaFile.Owner.RESERVATION && f.getOwnerId().equals(String.valueOf(r.getId()))
                && f.getTag() != null && (f.getKind() == MediaFile.Kind.PHOTO || f.getKind() == MediaFile.Kind.VIDEO);
        if (!ok) throw new EntityNotFoundException("Fichier introuvable");
        Inspection.Type t = Inspection.Type.valueOf(f.getTag().substring(0, f.getTag().indexOf(':')));
        inspections.findByReservationIdAndType(r.getId(), t).filter(i -> i.getStatus() == Inspection.Status.FINALIZED)
                .orElseThrow(() -> new EntityNotFoundException("Fichier introuvable"));
        return f;
    }

    @Transactional
    public InspectionDto acknowledge(String token, String ip, String agent) {
        Reservation r = byToken(token);
        Inspection i = inspections.findByReservationIdAndType(r.getId(), Inspection.Type.DEPARTURE)
                .filter(x -> x.getStatus() == Inspection.Status.FINALIZED).orElseThrow(() -> bad("Aucun état des lieux à confirmer"));
        if (i.getAcknowledgedAt() == null) {
            i.setAcknowledgedAt(LocalDateTime.now());
            i.setAcknowledgedIp(ip);
            i.setAcknowledgedAgent(agent == null ? null : agent.substring(0, Math.min(300, agent.length())));
            inspections.save(i);
            String carName = cars.findById(r.getCarId()).map(c -> c.getMarque() + " " + c.getModele()).orElse("—");
            String who = users.findById(Long.valueOf(r.getUserId())).map(u -> u.getPrenom() + " " + u.getNom()).orElse("Le client");
            notifications.stateConfirmed(r.getId(), who, carName);
        }
        return toDto(i);
    }

    // ---- helpers ---------------------------------------------------------------------------

    private Reservation reservation(Long id) { return reservations.findById(id).orElseThrow(() -> new EntityNotFoundException("Réservation introuvable")); }
    private Reservation byToken(String t) { return reservations.findByInspectionToken(t).orElseThrow(() -> new EntityNotFoundException("Lien invalide")); }
    private static IllegalArgumentException bad(String m) { return new IllegalArgumentException(m); }

    private Reservation withToken(Reservation r) {
        if (r.getInspectionToken() == null) {
            r.setInspectionToken(UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", ""));
            reservations.save(r);
        }
        return r;
    }
    private Inspection draft(Long resId, Inspection.Type t) {
        return inspections.findByReservationIdAndType(resId, t).orElseGet(() -> {
            Inspection n = new Inspection(); n.setReservationId(resId); n.setType(t); return inspections.save(n);
        });
    }
    private void requireFinalized(Long resId, Inspection.Type t, String msg) {
        if (!inspections.existsByReservationIdAndStatus(resId, Inspection.Status.FINALIZED)
                || inspections.findByReservationIdAndType(resId, t).filter(i -> i.getStatus() == Inspection.Status.FINALIZED).isEmpty()) throw bad(msg);
    }
    private InspectionDto finalized(Long resId, Inspection.Type t) {
        return inspections.findByReservationIdAndType(resId, t).filter(i -> i.getStatus() == Inspection.Status.FINALIZED).map(this::toDto).orElse(null);
    }
    private List<MediaFile> files(Long resId, Inspection.Type t) {
        String prefix = t.name() + ":";
        return media.findByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(MediaFile.Owner.RESERVATION, String.valueOf(resId)).stream()
                .filter(m -> m.getTag() != null && m.getTag().startsWith(prefix)
                        && (m.getKind() == MediaFile.Kind.PHOTO || m.getKind() == MediaFile.Kind.VIDEO)).toList();
    }
    private Set<String> tags(Long resId, Inspection.Type t) {
        return files(resId, t).stream().map(m -> m.getTag().substring(m.getTag().indexOf(':') + 1)).collect(Collectors.toSet());
    }
    private InspectionDto toDto(Inspection i) {
        List<InspectionDto.MediaRef> refs = files(i.getReservationId(), i.getType()).stream()
                .map(m -> new InspectionDto.MediaRef(m.getId(), m.getTag().substring(m.getTag().indexOf(':') + 1), m.getKind().name(), m.getContentType())).toList();
        return new InspectionDto(i.getId(), i.getType().name(), i.getStatus().name(), i.getOdometer(), i.getFuelPercent(), i.getNotes(),
                i.getFinalizedAt(), i.getAcknowledgedAt(),
                i.getDamages().stream().map(d -> new InspectionDto.DamageDto(d.getZone(), d.getDescription(), d.getSeverity())).toList(), refs);
    }

    public boolean existsByReservationIdAndStatus(Long reservationId, Inspection.Status status) {
        return inspections.existsByReservationIdAndStatus(reservationId, status);
    }
}
