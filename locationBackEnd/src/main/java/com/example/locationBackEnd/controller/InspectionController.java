package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.dto.InspectionDto;
import com.example.locationBackEnd.dto.InspectionForm;
import com.example.locationBackEnd.dto.InspectionOverview;
import com.example.locationBackEnd.dto.PublicInspectionView;
import com.example.locationBackEnd.entity.Inspection;
import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.service.FileStorageService;
import com.example.locationBackEnd.service.InspectionService;
import org.springframework.core.io.Resource;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.time.Duration;

@RestController
@RequestMapping("/inspections") @RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:4200")
public class InspectionController {
    private final InspectionService service;
    private final FileStorageService storage;

    @GetMapping("/reservation/{id}")
    public InspectionOverview overview(@PathVariable Long id) { return service.overview(id); }

    @PutMapping("/reservation/{id}/{type}")
    public InspectionDto save(@PathVariable Long id, @PathVariable Inspection.Type type, @RequestBody InspectionForm form) {
        return service.save(id, type, form);
    }

    @PostMapping("/reservation/{id}/{type}/finalize")
    public InspectionDto finalizeIt(@PathVariable Long id, @PathVariable Inspection.Type type) { return service.complete(id, type); }

    // Public: the client opens the secret link received on WhatsApp
    @GetMapping("/public/{token}")
    public PublicInspectionView view(@PathVariable String token) { return service.publicView(token); }

    @GetMapping("/public/{token}/media/{mediaId}")
    public ResponseEntity<Resource> media(@PathVariable String token, @PathVariable String mediaId) throws IOException {
        MediaFile f = service.publicMedia(token, mediaId);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(f.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(6)).cachePrivate())
                .body((Resource) storage.load(f));
    }

    @PostMapping("/public/{token}/acknowledge")
    public InspectionDto acknowledge(@PathVariable String token, HttpServletRequest req) {
        return service.acknowledge(token, req.getRemoteAddr(), req.getHeader("User-Agent"));
    }
}
