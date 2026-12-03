package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.AgencySettings;
import com.example.locationBackEnd.entity.MediaFile;
import com.example.locationBackEnd.repository.MediaFileRepository;
import com.example.locationBackEnd.service.AgencyService;
import com.example.locationBackEnd.service.AsyncMailer;
import com.example.locationBackEnd.service.FileStorageService;
import com.example.locationBackEnd.service.NotificationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/system") @RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:4200")
public class SystemController {

    private final FileStorageService storage;
    private final MediaFileRepository media;
    private final AgencyService agency;
    private final AsyncMailer mailer;
    private final NotificationService notifications;
    @Value("${spring.mail.username:}") private String mailUser;
    @Value("${app.public-base-url:http://localhost:8080}") private String baseUrl;

    public record Check(String key, String label, String status, String detail, String fix) {}
    public record Health(List<Check> checks, String notifyEmail) {}
    public record EmailForm(@NotBlank @Email String email) {}

    @GetMapping("/health")
    public Health health() {
        List<Check> c = new ArrayList<>();
        Path root = storage.root();
        boolean writable = Files.isWritable(root);
        c.add(new Check("storage", "Dossier des fichiers", writable ? "OK" : "ERROR", root.toString(),
                writable ? "" : "Vérifiez app.upload-dir et les droits d’écriture."));
        long missing = media.findAll().stream().filter(f -> !storage.exists(f)).count();
        c.add(new Check("files", "Fichiers envoyés", missing == 0 ? "OK" : "ERROR",
                missing == 0 ? "Tous les fichiers sont présents" : missing + " fichier(s) introuvable(s) sur le disque",
                missing == 0 ? "" : "Copiez l’ancien dossier « uploads » dans le dossier ci-dessus, ou demandez aux clients de renvoyer leurs documents."));
        boolean smtp = mailUser != null && !mailUser.isBlank();
        c.add(new Check("smtp", "Compte d’envoi d’e-mails", smtp ? "OK" : "WARN", smtp ? mailUser : "Non configuré",
                smtp ? "" : "Définissez MAIL_USER et MAIL_PASSWORD (mot de passe d’application Gmail), puis redémarrez le backend."));
        String to = notifications.recipient();
        c.add(new Check("notify", "E-mail de notification", to != null ? "OK" : "WARN", to != null ? to : "Non renseigné",
                to != null ? "" : "Saisissez votre e-mail ci-dessous."));
        String cc = agency.settings().getCountryCode();
        boolean ccOk = cc != null && cc.matches("\\d{1,4}");
        c.add(new Check("wa", "Indicatif pays (WhatsApp)", ccOk ? "OK" : "WARN", ccOk ? "+" + cc : "Manquant",
                ccOk ? "" : "Renseignez-le dans les informations de l’agence."));
        boolean local = baseUrl.contains("localhost");
        c.add(new Check("url", "Adresse publique", local ? "WARN" : "OK", baseUrl,
                local ? "Les liens (contrat, état du véhicule) ne s’ouvriront pas sur le téléphone d’un client tant que le site n’est pas en ligne." : ""));
        return new Health(c, to);
    }

    @PutMapping("/notify-email")
    public Health setNotify(@Valid @RequestBody EmailForm f) {
        AgencySettings s = agency.settings();
        s.setNotifyEmail(f.email().trim());
        agency.save(s);
        return health();
    }

    @PostMapping("/clean-missing")
    public Map<String, Object> cleanMissing() {
        List<MediaFile> lost = media.findAll().stream()
                .filter(f -> !storage.exists(f))
                .filter(f -> f.getKind() != MediaFile.Kind.CONTRACT_PDF && f.getKind() != MediaFile.Kind.CLIENT_SIGNATURE)
                .toList();
        media.deleteAll(lost);                       // the file is already gone: only the record is removed
        return Map.of("removed", lost.size());
    }

    @PostMapping("/test-email")
    public Map<String, Object> test() {
        String to = notifications.recipient();
        if (to == null) return Map.of("ok", false, "message", "Renseignez d’abord votre e-mail de notification.");
        try {
            NotificationService.Mail m = notifications.testMail(to);
            mailer.send(to, m.subject(), m.html(), notifications.inline(m.kind()), null, null);
            return Map.of("ok", true, "message", "E-mail envoyé à " + to + ". Regardez aussi vos courriers indésirables.");
        } catch (Exception e) {
            return Map.of("ok", false, "message", AsyncMailer.readable(e));
        }
    }
}