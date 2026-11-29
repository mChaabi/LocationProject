package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.AgencySettings;
import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.service.AgencyService;
import com.example.locationBackEnd.service.ContractPdfService;
import com.example.locationBackEnd.service.ContractService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Optional;

@RestController
@RequestMapping("/agency") @RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:4200")
public class AgencyController {
    private final AgencyService agency;
    private final ContractService contracts;
    private final ContractPdfService pdf;

    public record AgencyDto(String name, String address, String phone, String email, String legalInfo, String countryCode,
                            double deposit, String terms, boolean hasLogo, boolean hasStamp, boolean hasSignature) {}
    public record AgencyForm(@NotBlank String name, String address, String phone, String email, String legalInfo,
                             String countryCode, @PositiveOrZero double deposit, String terms) {}

    @GetMapping
    public AgencyDto get() { return dto(); }

    @PutMapping
    public AgencyDto save(@Valid @RequestBody AgencyForm f) {
        AgencySettings s = agency.settings();
        s.setName(f.name()); s.setAddress(f.address()); s.setPhone(f.phone()); s.setEmail(f.email());
        s.setLegalInfo(f.legalInfo()); s.setCountryCode(f.countryCode()); s.setDeposit(f.deposit()); s.setTerms(f.terms());
        agency.save(s);
        return dto();
    }

    @PostMapping("/assets/{kind}")
    public AgencyDto upload(@PathVariable MediaFile.Kind kind, @RequestParam MultipartFile file) throws IOException {
        agency.setAsset(kind, file);
        return dto();
    }

    @DeleteMapping("/assets/{kind}")
    public AgencyDto remove(@PathVariable MediaFile.Kind kind) throws IOException {
        agency.removeAsset(kind);
        return dto();
    }

    /** Only the logo is public. The stamp and signature are never served, they only appear inside PDFs. */
    @GetMapping("/logo")
    public ResponseEntity<byte[]> logo() throws IOException {
        Optional<MediaFile> logo = agency.asset(MediaFile.Kind.LOGO);
        if (logo.isEmpty()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(logo.get().getContentType()))
                .cacheControl(CacheControl.noCache()).body(agency.read(logo.get()));
    }

    @GetMapping(value = "/default-terms", produces = MediaType.TEXT_PLAIN_VALUE)
    public String defaultTerms() { return AgencyService.DEFAULT_TERMS; }

    @GetMapping("/sample-contract.pdf")
    public ResponseEntity<byte[]> sample() throws IOException {
        byte[] data = pdf.render(contracts.sampleView(), contracts.assets(null));
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).cacheControl(CacheControl.noStore()).body(data);
    }

    private AgencyDto dto() {
        AgencySettings s = agency.settings();
        return new AgencyDto(s.getName(), s.getAddress(), s.getPhone(), s.getEmail(), s.getLegalInfo(), s.getCountryCode(),
                s.getDeposit(), s.getTerms(), agency.asset(MediaFile.Kind.LOGO).isPresent(),
                agency.asset(MediaFile.Kind.STAMP).isPresent(), agency.asset(MediaFile.Kind.SIGNATURE).isPresent());
    }
}
