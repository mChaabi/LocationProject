package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContractView;
import com.example.locationBackEnd.entity.*;
import com.example.locationBackEnd.repository.*;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ContractService {

    private final ReservationRepository reservations;
    private final CarRepository cars;
    private final UserRepository users;
    private final ContractRepository contracts;
    private final MediaFileRepository media;
    private final AgencyService agency;
    private final ContractPdfService pdf;
    private final FileStorageService storage;
    private final NotificationService notifications;

    @Value("${app.public-base-url:http://localhost:8080}")
    private String baseUrl;

    @Transactional(readOnly = true)
    public ContractView view(Long reservationId) {
        Reservation r = reservations.findById(reservationId)
                .orElseThrow(() -> new EntityNotFoundException("Réservation introuvable"));
        Car car = cars.findById(r.getCarId()).orElseThrow(() -> new EntityNotFoundException("Voiture introuvable"));
        User u = users.findById(Long.valueOf(r.getUserId())).orElseThrow(() -> new EntityNotFoundException("Client introuvable"));
        Contract c = contracts.findByReservationId(reservationId).orElse(null);
        AgencySettings a = agency.settings();

        double discount = r.getRemise() == null ? 0 : r.getRemise();
        long days = Math.max(1, ChronoUnit.DAYS.between(r.getDateDebut(), r.getDateFin()));
        return new ContractView(number(r), c != null ? c.getSignedAt().toLocalDate() : LocalDate.now(),
                party(a), new ContractView.Party(u.getPrenom() + " " + u.getNom(), null, u.getTelephone(), u.getEmail(), null),
                new ContractView.Vehicle(car.getMarque() + " " + car.getModele(), car.getCouleur(), car.getAnnee(), car.getTypeBoite()),
                new ContractView.Rental(r.getDateDebut(), r.getDateFin(), days, Objects.requireNonNullElse(r.getExtras(), "")),
                new ContractView.Pricing(round(r.getPrixTotal() + discount), discount, r.getPrixTotal(), r.getPromoCode()),
                c != null ? new ContractView.Driver(c.getDriverAddress(), c.getLicenseNumber(), c.getBirthDate())
                        : new ContractView.Driver(u.getAdresse(), u.getNumeroPermis(), u.getDateNaissance()),
                clauses(a), a.getDeposit(), c != null, c == null ? null : c.getSignedAt());
    }

    /** Fake data for the "Aperçu" button in the admin */
    public ContractView sampleView() {
        AgencySettings a = agency.settings();
        return new ContractView("CTR-EXEMPLE", LocalDate.now(), party(a),
                new ContractView.Party("Jean Dupont", null, "+33 6 12 34 56 78", "jean.dupont@example.com", null),
                new ContractView.Vehicle("Chevrolet Camaro SS", "Bleu", 2022, "automatique"),
                new ContractView.Rental(LocalDate.now().plusDays(3), LocalDate.now().plusDays(8), 5, "GPS, Siège bébé"),
                new ContractView.Pricing(660, 66, 594, "BIENVENUE10"),
                new ContractView.Driver("12 rue des Lilas, 75011 Paris", "75AB12345", LocalDate.of(1990, 5, 14)),
                clauses(a), a.getDeposit(), false, null);
    }

    @Transactional
    public ContractView sign(Long resId, String userId, MultipartFile signature, boolean accepted, String ip, String agent) throws IOException {
        Reservation r = reservations.findById(resId).orElseThrow(() -> new EntityNotFoundException("Réservation introuvable"));
        if (!r.getUserId().equals(userId)) throw new IllegalArgumentException("Cette réservation ne vous appartient pas");
        if ("annulee".equals(r.getStatut())) throw new IllegalArgumentException("Réservation annulée");
        if (contracts.findByReservationId(resId).isPresent()) throw new IllegalArgumentException("Contrat déjà signé");
        if (!accepted) throw new IllegalArgumentException("Vous devez accepter les conditions du contrat");

        User u = users.findById(Long.valueOf(userId)).orElseThrow(() -> new EntityNotFoundException("Client introuvable"));
        if (blank(u.getAdresse()) || blank(u.getNumeroPermis()) || u.getDateNaissance() == null)
            throw new IllegalArgumentException("Complétez votre dossier conducteur (étape 1) avant de signer");
        if (u.getDateNaissance().isAfter(LocalDate.now().minusYears(18))) throw new IllegalArgumentException("Le conducteur doit être majeur");

        byte[] png = signature.getBytes();
        if (png.length < 200 || png.length > 400_000 || !isPng(png)) throw new IllegalArgumentException("Signature invalide");
        MediaFile sig = storage.storeBytes(png, "image/png", MediaFile.Owner.RESERVATION, String.valueOf(resId),
                MediaFile.Kind.CLIENT_SIGNATURE, "signature.png");

        Contract c = new Contract();
        c.setReservationId(resId);
        c.setNumber(number(r));
        c.setDriverAddress(u.getAdresse());          // snapshot of the profile at signing time
        c.setLicenseNumber(u.getNumeroPermis());
        c.setBirthDate(u.getDateNaissance());
        c.setSignedAt(LocalDateTime.now());
        c.setSignerIp(ip);
        c.setSignerAgent(agent == null ? null : agent.substring(0, Math.min(300, agent.length())));
        c.setSignatureMediaId(sig.getId());
        c.setShareToken(UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", ""));
        contracts.save(c);

        ContractView signed = view(resId);
        byte[] pdfBytes = pdf.render(signed, assets(png));
        MediaFile file = storage.storeBytes(pdfBytes, "application/pdf", MediaFile.Owner.RESERVATION,
                String.valueOf(resId), MediaFile.Kind.CONTRACT_PDF, c.getNumber() + ".pdf");
        c.setPdfMediaId(file.getId());
        c.setPdfSha256(sha256(pdfBytes));
        contracts.save(c);

        notifications.newReservation(signed, pdfBytes, resId);   // e-mail to the agency
        return signed;
    }

    private static boolean blank(String s) { return s == null || s.isBlank(); }

    /** Signed: the stored file, untouched. Not signed: a preview generated on the fly. */
    public byte[] pdfFor(Long reservationId) throws IOException {
        Contract c = contracts.findByReservationId(reservationId).orElse(null);
        if (c != null && c.getPdfMediaId() != null) {
            return storage.read(media.findById(c.getPdfMediaId()).orElseThrow(() -> new EntityNotFoundException("PDF introuvable")));
        }
        return pdf.render(view(reservationId), assets(null));
    }

    public byte[] pdfByToken(String token) throws IOException {
        Contract c = contracts.findByShareToken(token).orElseThrow(() -> new EntityNotFoundException("Lien invalide"));
        return pdfFor(c.getReservationId());
    }

    public record Download(byte[] data, String number) {}

    public String shareUrl(Long reservationId) {
        Contract c = contracts.findByReservationId(reservationId)
                .orElseThrow(() -> new IllegalArgumentException("Le contrat n’est pas encore signé"));
        return baseUrl + "/api/contracts/d/" + c.getShareToken().substring(0, 20);     // short link
    }

    public Download downloadByCode(String code) throws IOException {
        if (code == null || code.length() < 20 || !code.matches("[0-9a-f]+")) throw new EntityNotFoundException("Lien invalide");
        List<Contract> found = contracts.findByShareTokenStartingWith(code);
        if (found.size() != 1) throw new EntityNotFoundException("Lien invalide");
        Contract c = found.get(0);
        return new Download(pdfFor(c.getReservationId()), c.getNumber());
    }

    public ContractPdfService.Assets assets(byte[] clientSignature) throws IOException {
        return new ContractPdfService.Assets(agency.bytes(MediaFile.Kind.LOGO), agency.bytes(MediaFile.Kind.STAMP),
                agency.bytes(MediaFile.Kind.SIGNATURE), clientSignature);
    }

    // ---- helpers -------------------------------------------------------------------------
    private static String number(Reservation r) { return "CTR-" + r.getDateDebut().getYear() + "-" + String.format("%05d", r.getId()); }
    private static ContractView.Party party(AgencySettings a) { return new ContractView.Party(a.getName(), a.getAddress(), a.getPhone(), a.getEmail(), a.getLegalInfo()); }
    private static double round(double v) { return Math.round(v * 100) / 100.0; }

    private static List<String> clauses(AgencySettings a) {
        String caution = String.format(Locale.FRANCE, "%.0f €", a.getDeposit());
        return Arrays.stream(Objects.requireNonNullElse(a.getTerms(), "").split("\\R"))
                .map(String::trim).filter(s -> !s.isEmpty()).map(s -> s.replace("{caution}", caution)).toList();
    }
    private static boolean isPng(byte[] b) {
        byte[] sig = { (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        return b.length > 8 && Arrays.equals(Arrays.copyOf(b, 8), sig);
    }
    private static String sha256(byte[] data) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data)); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
