package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.dto.ContractView;
import com.example.locationBackEnd.security.Authz;
import com.example.locationBackEnd.security.Perm;
import com.example.locationBackEnd.service.ClientMailService;
import com.example.locationBackEnd.service.ContractService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.util.Map;

@RestController @RequestMapping("/contracts") @RequiredArgsConstructor
public class ContractController {
    private final ContractService service;
    private final Authz authz;
    private final ClientMailService clientMails;

    @GetMapping("/reservation/{id}")
    public ContractView view(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        authz.requireReservationAccess(jwt, id);
        return service.view(id);
    }

    @PostMapping(value = "/reservation/{id}/sign", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ContractView sign(@PathVariable Long id, @RequestParam MultipartFile signature, @RequestParam boolean accepted,
                             HttpServletRequest req, @AuthenticationPrincipal Jwt jwt) throws IOException {
        authz.requireReservationAccess(jwt, id);          // the client, or the agency signing at the counter
        return service.sign(id, authz.ownerOf(id), signature, accepted, req.getRemoteAddr(), req.getHeader("User-Agent"));
    }

    @PostMapping("/reservation/{id}/send-email")
    public Map<String, Boolean> sendEmail(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        Authz.requirePermission(jwt, Perm.MANAGE_CONTRACTS, Perm.MANAGE_RESERVATIONS);
        clientMails.contract(id);
        return Map.of("queued", true);
    }

    @GetMapping("/reservation/{id}/pdf")
    public ResponseEntity<byte[]> pdf(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) throws IOException {
        authz.requireReservationAccess(jwt, id);
        return pdfResponse(service.pdfFor(id), service.view(id).number());
    }

    /** Short link sent by WhatsApp: one tap downloads the signed PDF */
    @GetMapping("/d/{code}")
    public ResponseEntity<byte[]> download(@PathVariable String code) throws IOException {
        ContractService.Download d = service.downloadByCode(code);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("contrat-" + d.number() + ".pdf").build().toString())
                .cacheControl(CacheControl.noStore()).body(d.data());
    }

    @GetMapping("/reservation/{id}/share-link")
    public Map<String, String> shareLink(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        authz.requireReservationAccess(jwt, id);
        return Map.of("url", service.shareUrl(id));
    }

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