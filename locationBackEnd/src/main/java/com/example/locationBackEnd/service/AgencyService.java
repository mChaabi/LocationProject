package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.AgencySettings;
import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.repository.AgencySettingsRepository;
import com.example.locationBackEnd.repository.MediaFileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AgencyService {

    private static final String ID = "1";
    private static final Set<MediaFile.Kind> BRAND = Set.of(MediaFile.Kind.LOGO, MediaFile.Kind.STAMP, MediaFile.Kind.SIGNATURE);

    public static final String DEFAULT_TERMS = """
        Objet : le loueur met à la disposition du locataire le véhicule désigné ci-dessus, pour la période indiquée, en bon état de marche.
        Conducteur : seul le locataire, titulaire d’un permis de conduire valide, est autorisé à conduire. Tout autre conducteur doit être déclaré et accepté par le loueur.
        Carburant : le véhicule est remis avec le niveau de carburant indiqué à l’état des lieux et doit être restitué au même niveau.
        Dépôt de garantie : un dépôt de {caution} est demandé à la remise des clés. Il est restitué après contrôle du véhicule, déduction faite des sommes éventuellement dues.
        Assurance : l’assurance obligatoire est incluse. Une franchise reste à la charge du locataire en cas de sinistre responsable ou de dommage non couvert.
        État des lieux : un état des lieux contradictoire est établi à la remise et à la restitution. Les dommages non signalés à la remise sont présumés causés pendant la location.
        Restitution : le véhicule doit être restitué à la date et au lieu convenus. Tout jour entamé en retard peut être facturé.
        Interdictions : sous-location, usage en compétition, transport de personnes ou de marchandises à titre onéreux, conduite sous l’emprise d’alcool ou de stupéfiants.
        Infractions : amendes, péages et frais liés à une infraction commise pendant la location sont à la charge du locataire.
        Annulation et litiges : les conditions d’annulation sont celles indiquées lors de la réservation. En cas de litige, les juridictions compétentes sont celles du siège du loueur.
        """;

    private final AgencySettingsRepository repo;
    private final MediaFileRepository media;
    private final FileStorageService storage;

    public AgencySettings settings() { return repo.findById(1L).orElseGet(() -> repo.save(defaults())); }
    public AgencySettings save(AgencySettings s) { return repo.save(s); }

    @Transactional
    public void setAsset(MediaFile.Kind kind, MultipartFile file) throws IOException {
        if (!BRAND.contains(kind)) throw new IllegalArgumentException("Type d’image non autorisé");
        MediaFile created = storage.store(file, MediaFile.Owner.AGENCY, ID, kind);
        for (MediaFile old : all(kind)) if (!old.getId().equals(created.getId())) storage.delete(old);
    }

    public void removeAsset(MediaFile.Kind kind) throws IOException { for (MediaFile f : all(kind)) storage.delete(f); }
    public Optional<MediaFile> asset(MediaFile.Kind kind) {
        return all(kind).stream().filter(storage::exists).findFirst();   // ignore records whose file is gone
    }
    public byte[] read(MediaFile f) throws IOException { return storage.read(f); }
    public byte[] bytes(MediaFile.Kind kind) throws IOException {
        Optional<MediaFile> f = asset(kind);
        return f.isPresent() ? storage.read(f.get()) : null;
    }

    private List<MediaFile> all(MediaFile.Kind kind) {
        return media.findByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(MediaFile.Owner.AGENCY, ID).stream()
                .filter(m -> m.getKind() == kind).toList();
    }

    private AgencySettings defaults() {
        AgencySettings s = new AgencySettings();
        s.setName("AutoDrive"); s.setAddress("123 Avenue des Champs-Élysées, Paris");
        s.setPhone("+33 1 23 45 67 89"); s.setEmail("contact@autodrive.com");
        s.setCountryCode("33"); s.setDeposit(500); s.setTerms(DEFAULT_TERMS);
        return s;
    }
}
