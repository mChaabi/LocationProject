package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.repository.MediaFileRepository;
import com.example.locationBackEnd.repository.UserRepository;
import com.example.locationBackEnd.security.Authz;
import com.example.locationBackEnd.service.*;
import org.springframework.core.io.Resource;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@RestController @RequestMapping("/media") @RequiredArgsConstructor
public class MediaController {

    private static final Pattern INSPECTION_TAG =
            Pattern.compile("^(DEPARTURE|RETURN):(front|rear|left|right|interior|dashboard|video|extra)$");

    private final FileStorageService storage;
    private final MediaFileRepository repo;
    private final InspectionService inspections;
    private final NotificationService notifications;
    private final UserRepository users;
    private final Authz authz;
    private final TokenService tokens;
    private final JwtDecoder decoder;
    private final ClientMailService clientMails;

    public record MediaDto(String id, String ownerType, String ownerId, String kind, String review, String name,
                           String contentType, long size, LocalDateTime createdAt, String note, String tag,
                           boolean missing) {
        static MediaDto of(MediaFile f) {
            return of(f, false);
        }

        public static MediaDto of(MediaFile f, boolean missing) {
            return new MediaDto(f.getId(), f.getOwnerType().name(), f.getOwnerId(), f.getKind().name(),
                    f.getReview().name(), f.getOriginalName(), f.getContentType(), f.getSize(),
                    f.getCreatedAt(), f.getReviewNote(), f.getTag(), missing);
        }
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MediaDto> upload(@RequestParam MultipartFile file, @RequestParam MediaFile.Owner ownerType,
                                           @RequestParam String ownerId, @RequestParam MediaFile.Kind kind, @RequestParam(required = false) String tag,
                                           @AuthenticationPrincipal Jwt jwt) throws IOException {
        authz.requireWrite(jwt, ownerType, ownerId);
        String t = tag == null || tag.isBlank() ? null : tag;
        if (t != null) {
            if (ownerType != MediaFile.Owner.RESERVATION || !INSPECTION_TAG.matcher(t).matches())
                throw new IllegalArgumentException("Étiquette invalide");
            if (t.endsWith(":video") != (kind == MediaFile.Kind.VIDEO))
                throw new IllegalArgumentException("Ce fichier ne correspond pas à l’emplacement choisi");
            inspections.requireEditable(Long.valueOf(ownerId), t.substring(0, t.indexOf(':')));
        }
        MediaFile saved = storage.store(file, ownerType, ownerId, kind, t);
        if (t != null && !t.endsWith(":extra")) {                // one file per slot: the new one replaces the old one
            for (MediaFile old : repo.findByOwnerTypeAndOwnerIdAndTag(ownerType, ownerId, t))
                if (!old.getId().equals(saved.getId())) storage.delete(old);
        }
        if (ownerType == MediaFile.Owner.USER) {
            String who = users.findById(Long.valueOf(ownerId)).map(u -> u.getPrenom() + " " + u.getNom()).orElse("Un client");
            notifications.documentUploaded(who, kind == MediaFile.Kind.LICENSE ? "Permis de conduire" : "Pièce d’identité");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(MediaDto.of(saved, !storage.exists(saved)));
    }



    @GetMapping
    public List<MediaDto> list(@RequestParam MediaFile.Owner ownerType, @RequestParam String ownerId, @AuthenticationPrincipal Jwt jwt) {
        authz.requireRead(jwt, ownerType, ownerId);
        return repo.findByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(ownerType, ownerId).stream().map(f -> MediaDto.of(f, !storage.exists(f))).toList();
    }

    @GetMapping("/{id}/content")
    public ResponseEntity<Resource> content(@PathVariable String id, @RequestParam(required = false) String t,
                                            @AuthenticationPrincipal Jwt jwt) {
        MediaFile f = find(id);
        if (!validLink(t, id)) authz.requireRead(jwt, f.getOwnerType(), f.getOwnerId());
        if (!storage.exists(f)) throw new EntityNotFoundException("Fichier introuvable sur le serveur");
        boolean open = f.getOwnerType() == MediaFile.Owner.CAR || f.getOwnerType() == MediaFile.Owner.AGENCY;
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(f.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(f.getStoredName()).build().toString())
                .cacheControl(open ? CacheControl.maxAge(Duration.ofHours(1)) : CacheControl.noStore())
                .body((Resource) storage.load(f));
    }

    /** Short link for <video>, which cannot send the Authorization header */
    @GetMapping("/{id}/link")
    public Map<String, String> link(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) {
        MediaFile f = find(id);
        authz.requireRead(jwt, f.getOwnerType(), f.getOwnerId());
        return Map.of("token", tokens.mediaToken(id));
    }

    @PutMapping("/{id}/review")
    public MediaDto review(
            @PathVariable String id,
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam MediaFile.Review value,
            @RequestParam(required = false) String note) { // check your actual parameter name/type

        MediaFile f = find(id);
        authz.requireWrite(jwt, f.getOwnerType(), f.getOwnerId()); // match your authz method name

        f.setReview(value); // update review status/note on f if your entity uses setters
        MediaFile saved = repo.save(f);

        if (value == MediaFile.Review.REJECTED && f.getOwnerType() == MediaFile.Owner.USER) {
            String label = f.getKind() == MediaFile.Kind.LICENSE ? "Permis de conduire"
                    : f.getKind() == MediaFile.Kind.ID_CARD ? "Pièce d'identité" : "Document";
            clientMails.documentRefused(f.getOwnerId(), label, f.getReviewNote());
        }

        return MediaDto.of(f, !storage.exists(f));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) throws IOException {
        MediaFile f = find(id);
        authz.requireWrite(jwt, f.getOwnerType(), f.getOwnerId());
        if (f.getTag() != null) inspections.requireEditable(Long.valueOf(f.getOwnerId()), f.getTag().substring(0, f.getTag().indexOf(':')));
        storage.delete(f);
        return ResponseEntity.noContent().build();
    }

    private boolean validLink(String t, String id) {
        if (t == null || t.isBlank()) return false;
        try { return id.equals(decoder.decode(t).getClaimAsString("media")); } catch (JwtException e) { return false; }
    }
    private MediaFile find(String id) { return repo.findById(id).orElseThrow(() -> new EntityNotFoundException("Fichier introuvable")); }
}