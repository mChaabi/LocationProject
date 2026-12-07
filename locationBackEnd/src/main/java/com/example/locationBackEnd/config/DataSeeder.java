package com.example.locationBackEnd.config;

import com.example.locationBackEnd.entity.*;
import com.example.locationBackEnd.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {
    private final CarRepository cars;
    private final UserRepository users;
    private final BCryptPasswordEncoder encoder;
    private final ExtraOptionRepository extras;
    private final DiscountRuleRepository rules;
    private final PromoCodeRepository promos;
    @Value("${app.admin.email}") private String adminEmail;
    @Value("${app.admin.password}") private String adminPassword;

    @Override
    public void run(String... args) {
        if (users.count() == 0) {
            users.save(User.builder().nom("Admin").prenom("Agence").email("admin@autodrive.com")
                    .password(encoder.encode("admin123")).telephone("0600000000").role("admin").build());
        }
        if (cars.count() == 0) {
            cars.saveAll(List.of(
                    car("Chevrolet", "Camaro SS", "automatique", "Bleu", 2022, 120,
                            "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?q=80&w=800"),
                    car("BMW", "Série 3", "automatique", "Noir", 2023, 95, ""),
                    car("Renault", "Clio 5", "manuelle", "Rouge", 2022, 40, ""),
                    car("Tesla", "Model 3", "automatique", "Blanc", 2024, 110, "")));
        }

        String targetEmail = (adminEmail != null && !adminEmail.isBlank()) ? adminEmail : "admin@autodrive.com";
        String targetPassword = (adminPassword != null && !adminPassword.isBlank()) ? adminPassword : "admin123";

        if (!users.existsByEmail(targetEmail)) {
            users.save(User.builder()
                    .nom("Admin")
                    .prenom("Agence")
                    .email(targetEmail)
                    .password(encoder.encode(targetPassword))
                    .telephone("0600000000")
                    .role("admin")
                    .build());
        }
        if (extras.count() == 0) {
            option("📍", "GPS", "Navigation guidée, sans utiliser vos données mobiles.", 5);
            option("👶", "Siège bébé", "Siège homologué, installé avant la remise des clés.", 4);
            option("🧑‍✈️", "2ᵉ conducteur", "Partagez la route avec un second conducteur autorisé.", 8);
            option("🛡️", "Assurance premium", "Franchise réduite et assistance prioritaire.", 10);
            option("📶", "Wi-Fi 4G", "Un hotspot dans la voiture pour tous les passagers.", 3);
            option("🧳", "Galerie de toit", "Plus d’espace pour valises et équipements.", 6);
            option("♾️", "Kilométrage illimité", "Roulez sans compter, sans frais supplémentaires.", 12);
            option("❄️", "Chaînes neige", "Équipement hiver pour les routes de montagne.", 4);
        }

        if (rules.count() == 0) {
            rules.saveAll(List.of(
                    rule(DiscountRule.Kind.LOYALTY, "Bronze", 1, 5), rule(DiscountRule.Kind.LOYALTY, "Silver", 3, 10),
                    rule(DiscountRule.Kind.LOYALTY, "Gold", 6, 15),
                    rule(DiscountRule.Kind.DURATION, "Long séjour", 7, 5), rule(DiscountRule.Kind.DURATION, "Très long séjour", 14, 10)));
        }
        if (promos.count() == 0) promos.save(PromoCode.builder().code("BIENVENUE10").percent(10).build());

        if (!users.existsByEmail(adminEmail)) {
            users.save(User.builder().nom("Admin").prenom("Agence").email(adminEmail)
                    .password(encoder.encode(adminPassword)).telephone("0600000000").role("admin").build());
        }

    }

    private void option(String icon, String name, String desc, double price) {
        extras.findByName(name).ifPresentOrElse(
                o -> { if (o.getDescription() == null) { o.setDescription(desc); extras.save(o); } },   // never overwrite admin edits
                () -> extras.save(ExtraOption.builder().icon(icon).name(name).description(desc).price(price).build()));
    }

    private Car car(String marque, String modele, String boite, String couleur, int annee, double prix, String img) {
        return Car.builder().marque(marque).modele(modele).typeBoite(boite).couleur(couleur)
                .annee(annee).prixJournalier(prix).disponible(true).imageUrL(img).build();
    }

    private DiscountRule rule(DiscountRule.Kind k, String name, int threshold, int rate) {
        return DiscountRule.builder().kind(k).name(name).threshold(threshold).rate(rate).build();
    }
}