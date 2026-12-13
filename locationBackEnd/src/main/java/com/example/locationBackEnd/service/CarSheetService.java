package com.example.locationBackEnd.service;

import com.example.locationBackEnd.entity.CarSheet;
import com.example.locationBackEnd.repository.CarRepository;
import com.example.locationBackEnd.repository.CarSheetRepository;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CarSheetService {
    private final CarSheetRepository repo;
    private final CarRepository cars;

    public record Pub(String carburant, Integer places, Integer portes, Integer bagages, Integer puissance, Integer kmInclus,
                      String description, List<String> equipements, String typeAssurance, Double franchise) {}

    public record Full(String carburant, @Min(1) @Max(99) Integer places, @Min(1) @Max(9) Integer portes, @Min(0) @Max(20) Integer bagages,
                       @Min(1) @Max(2000) Integer puissance, @Min(0) @Max(100000) Integer kmInclus, @Size(max = 2000) String description,
                       List<String> equipements, @Size(max = 60) String typeAssurance, @PositiveOrZero Double franchise,
                       @Size(max = 80) String assureur, @Size(max = 60) String numeroPolice,
                       @Size(max = 20) String immatriculation, @PositiveOrZero Integer kilometrage,
                       LocalDate assuranceExpire, LocalDate controleExpire) {}

    public record Alert(String carId, String car, String kind, LocalDate date, long daysLeft) {}

    public Pub publicView(String carId) {
        return repo.findById(carId)
                .map(s -> new Pub(s.getCarburant(), s.getPlaces(), s.getPortes(), s.getBagages(), s.getPuissance(), s.getKmInclus(),
                        s.getDescription(), split(s.getEquipements()), s.getTypeAssurance(), s.getFranchise()))
                .orElseGet(() -> new Pub(null, null, null, null, null, null, null, List.of(), null, null));
    }

    public Full fullView(String carId) {
        return repo.findById(carId).map(this::toFull)
                .orElseGet(() -> new Full(null, null, null, null, null, null, null, List.of(),
                        null, null, null, null, null, null, null, null));
    }

    @Transactional
    public Full save(String carId, Full f) {
        if (!cars.existsById(carId)) throw new EntityNotFoundException("Voiture introuvable");
        CarSheet s = repo.findById(carId).orElseGet(() -> { CarSheet n = new CarSheet(); n.setCarId(carId); return n; });
        s.setCarburant(blank(f.carburant()));
        s.setPlaces(f.places());
        s.setPortes(f.portes());
        s.setBagages(f.bagages());
        s.setPuissance(f.puissance());
        s.setKmInclus(f.kmInclus());
        s.setDescription(blank(f.description()));
        s.setEquipements(join(f.equipements()));
        s.setTypeAssurance(blank(f.typeAssurance()));
        s.setFranchise(f.franchise());
        s.setAssureur(blank(f.assureur()));
        s.setNumeroPolice(blank(f.numeroPolice()));
        s.setImmatriculation(blank(f.immatriculation()));
        s.setKilometrage(f.kilometrage());
        s.setAssuranceExpire(f.assuranceExpire());
        s.setControleExpire(f.controleExpire());
        return toFull(repo.save(s));
    }

    /** Insurance or technical inspection expiring within 30 days (or already expired) */
    public List<Alert> alerts() {
        LocalDate today = LocalDate.now(), limit = today.plusDays(30);
        List<Alert> out = new ArrayList<>();
        for (CarSheet s : repo.findAll()) {
            String name = cars.findById(s.getCarId()).map(c -> c.getMarque() + " " + c.getModele()).orElse(null);
            if (name == null) continue;
            if (s.getAssuranceExpire() != null && !s.getAssuranceExpire().isAfter(limit))
                out.add(new Alert(s.getCarId(), name, "ASSURANCE", s.getAssuranceExpire(), ChronoUnit.DAYS.between(today, s.getAssuranceExpire())));
            if (s.getControleExpire() != null && !s.getControleExpire().isAfter(limit))
                out.add(new Alert(s.getCarId(), name, "CONTROLE", s.getControleExpire(), ChronoUnit.DAYS.between(today, s.getControleExpire())));
        }
        out.sort(Comparator.comparingLong(Alert::daysLeft));
        return out;
    }

    private Full toFull(CarSheet s) {
        return new Full(s.getCarburant(), s.getPlaces(), s.getPortes(), s.getBagages(), s.getPuissance(), s.getKmInclus(), s.getDescription(),
                split(s.getEquipements()), s.getTypeAssurance(), s.getFranchise(), s.getAssureur(), s.getNumeroPolice(), s.getImmatriculation(), s.getKilometrage(),
                s.getAssuranceExpire(), s.getControleExpire());
    }

    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }
    private static List<String> split(String v) { return v == null || v.isBlank() ? List.of() : Arrays.asList(v.split("\\|")); }
    private static String join(List<String> l) {
        if (l == null) return null;
        String r = l.stream().filter(Objects::nonNull).map(x -> x.replace("|", "").trim())
                .filter(x -> !x.isEmpty() && x.length() <= 40).distinct().limit(30).collect(Collectors.joining("|"));
        return r.isEmpty() ? null : r;
    }
}