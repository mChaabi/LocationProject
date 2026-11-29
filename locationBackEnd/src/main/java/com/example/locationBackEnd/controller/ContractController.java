package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.dto.ContractView;
import com.example.locationBackEnd.service.ContractService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/contracts") @RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:4200")
public class ContractController {
    private final ContractService service;

    @GetMapping("/reservation/{id}")
    public ContractView view(@PathVariable Long id) { return service.view(id); }

    @PostMapping(value = "/reservation/{id}/sign", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ContractView sign(@PathVariable Long id, @RequestParam MultipartFile signature, @RequestParam String userId,
                             @RequestParam String address, @RequestParam String licenseNumber,
                             @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate birthDate,
                             @RequestParam boolean accepted, HttpServletRequest req) throws IOException {
        return service.sign(id, userId, signature, address, licenseNumber, birthDate, accepted,
                req.getRemoteAddr(), req.getHeader("User-Agent"));
    }

    @GetMapping("/reservation/{id}/pdf")
    public ResponseEntity<byte[]> pdf(@PathVariable Long id) throws IOException {
        return pdfResponse(service.pdfFor(id), service.view(id).number());
    }

    @GetMapping("/reservation/{id}/share-link")
    public Map<String, String> shareLink(@PathVariable Long id) { return Map.of("url", service.shareUrl(id)); }

    /** Public link sent by WhatsApp or e-mail: the token is the secret */
    @GetMapping("/share/{token}")
    public ResponseEntity<byte[]> shared(@PathVariable String token) throws IOException {
        return pdfResponse(service.pdfByToken(token), "contrat");
    }

    private ResponseEntity<byte[]> pdfResponse(byte[] data, String name) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(name + ".pdf").build().toString())
                .cacheControl(CacheControl.noStore()).body(data);
    }
}
