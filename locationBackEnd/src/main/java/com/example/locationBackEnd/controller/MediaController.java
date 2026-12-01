package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.repository.MediaFileRepository;
import com.example.locationBackEnd.service.FileStorageService;
import com.example.locationBackEnd.service.InspectionService;
import com.example.locationBackEnd.service.NotificationService;
import jakarta.annotation.Resource;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/media") @RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:4200")
public class MediaController {
    private final FileStorageService storage;
    private final MediaFileRepository repo;
    private final InspectionService inspections;
    private final NotificationService notifications;

    private static final Pattern INSPECTION_TAG =
            Pattern.compile("^(DEPARTURE|RETURN):(front|rear|left|right|interior|dashboard|video|extra)$");

    public record MediaDto(String id, String ownerType, String ownerId, String kind, String review,
                           String name, String contentType, long size, String tag,LocalDateTime createdAt) {
        static MediaDto of(MediaFile f) {
            return new MediaDto(f.getId(), f.getOwnerType().name(), f.getOwnerId(), f.getKind().name(),
                    f.getReview().name(), f.getOriginalName(), f.getContentType(), f.getSize(),f.getTag(), f.getCreatedAt());
        }
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MediaDto> upload(@RequestParam MultipartFile file, @RequestParam MediaFile.Owner ownerType,
                                           @RequestParam String ownerId, @RequestParam MediaFile.Kind kind,
                                           @RequestParam(required = false) String tag) throws IOException {
        String t = tag == null || tag.isBlank() ? null : tag;
        if (t != null) {
            if (ownerType != MediaFile.Owner.RESERVATION || !INSPECTION_TAG.matcher(t).matches())
                throw new IllegalArgumentException("Étiquette invalide");
            if (t.endsWith(":video") != (kind == MediaFile.Kind.VIDEO))
                throw new IllegalArgumentException("Ce fichier ne correspond pas à l’emplacement choisi");
            inspections.requireEditable(Long.valueOf(ownerId), t.substring(0, t.indexOf(':')));
        }
        MediaFile saved = storage.store(file, ownerType, ownerId, kind, t);
        if (t != null && !t.endsWith(":extra")) {            // one file per slot: the new one replaces the old one
            for (MediaFile old : repo.findByOwnerTypeAndOwnerIdAndTag(ownerType, ownerId, t))
                if (!old.getId().equals(saved.getId())) storage.delete(old);
        }
        if (ownerType == MediaFile.Owner.USER)
            notifications.publish("DOCUMENT", "Nouveau document à vérifier",
                    kind == MediaFile.Kind.LICENSE ? "Permis de conduire" : "Pièce d’identité", "/admin?tab=clients", null, null, null, null);
        return ResponseEntity.status(HttpStatus.CREATED).body(MediaDto.of(saved));
    }

    @GetMapping
    public List<MediaDto> list(@RequestParam MediaFile.Owner ownerType, @RequestParam String ownerId) {
        return repo.findByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(ownerType, ownerId).stream().map(MediaDto::of).toList();
    }

    @GetMapping("/{id}/content")
    public ResponseEntity<Resource> content(@PathVariable String id) {
        MediaFile f = find(id);
        if (!storage.exists(f)) throw new EntityNotFoundException("Fichier introuvable sur le serveur");
        boolean open = f.getOwnerType() == MediaFile.Owner.CAR || f.getOwnerType() == MediaFile.Owner.AGENCY;
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(f.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(f.getStoredName()).build().toString())
                .cacheControl(open ? CacheControl.maxAge(Duration.ofHours(1)) : CacheControl.noStore())
                .body((Resource) storage.load(f));
    }

    @PutMapping("/{id}/review")
    public MediaDto review(@PathVariable String id, @RequestParam MediaFile.Review value,
                           @RequestParam(required = false) String note) {
        MediaFile f = find(id);
        f.setReview(value);
        String n = note == null ? "" : note.trim();
        f.setReviewNote(value == MediaFile.Review.REJECTED && !n.isEmpty() ? n.substring(0, Math.min(300, n.length())) : null);
        return MediaDto.of(repo.save(f));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) throws IOException {
        MediaFile f = find(id);
        if (f.getTag() != null) inspections.requireEditable(Long.valueOf(f.getOwnerId()), f.getTag().substring(0, f.getTag().indexOf(':')));
        storage.delete(f);
        return ResponseEntity.noContent().build();
    }

    private MediaFile find(String id) {
        return repo.findById(id).orElseThrow(() -> new EntityNotFoundException("Fichier introuvable"));
    }
}