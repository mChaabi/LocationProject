package com.example.locationBackEnd.config;

import com.example.locationBackEnd.entity.ExtraOption;
import com.example.locationBackEnd.repository.ExtraOptionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class InsuranceSeeder implements CommandLineRunner {
    private final ExtraOptionRepository repo;

    @Override
    public void run(String... args) {
        if (repo.findAll().stream().anyMatch(o -> "INSURANCE".equals(o.getCategory()))) return;
        repo.save(pack("🛡️", "Confort", "Franchise réduite, bris de glace et pneus couverts.", 8, 500, false));
        repo.save(pack("👑", "Premium", "Zéro franchise, assistance 24h/24 et véhicule de remplacement.", 15, 0, true));
    }

    private ExtraOption pack(String icon, String name, String desc, double price, double franchise, boolean rec) {
        ExtraOption o = new ExtraOption();
        o.setIcon(icon); o.setName(name); o.setDescription(desc); o.setPrice(price);
        o.setCategory("INSURANCE"); o.setFranchise(franchise); o.setRecommended(rec);
        return o;
    }
}
