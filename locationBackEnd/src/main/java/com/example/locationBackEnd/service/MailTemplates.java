package com.example.locationBackEnd.service;

import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.util.HtmlUtils;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;

public final class MailTemplates {
    private static final Logger log = LoggerFactory.getLogger(MailTemplates.class);
    private MailTemplates() {}

    public enum Kind {
        RESERVATION("banner-reservation", "#6366f1", "#eef2ff", "Vérifier le permis", "Accepter la réservation", "Prévenir le client"),
        DOCUMENT("banner-document", "#d97706", "#fef3c7", "Ouvrir le document", "Valider ou refuser", "Informer le client"),
        STATE("banner-state", "#059669", "#d1fae5", "Consulter le constat", "Archiver la confirmation", "Remettre les clés"),
        CONFIRMED("banner-confirmed", "#059669", "#d1fae5", "Présentez-vous à l’agence", "Apportez permis et pièce d’identité", "Bonne route !"),
        REMINDER("banner-reminder", "#2563eb", "#dbeafe", "Préparez vos documents", "Soyez à l’heure au rendez-vous", "Bonne route !"),
        ACTION("banner-action", "#d97706", "#fef3c7", "Ouvrez votre espace", "Renvoyez le document", "Nous validons aussitôt"),
        CANCELLED("banner-cancelled", "#dc2626", "#fee2e2", "Consultez le détail", "Choisissez une autre date", "Contactez-nous si besoin");
        public final String banner, accent, tint;
        public final String[] steps;
        Kind(String banner, String accent, String tint, String... steps) {
            this.banner = banner; this.accent = accent; this.tint = tint; this.steps = steps;
        }
    }
    public record Fact(String label, String value) {}
    public record Content(Kind kind, String preheader, String badge, String headline, String lead, List<Fact> facts,
                          String buttonLabel, String buttonUrl, String note, String agencyName, String agencyAddress) {}

    private static final String PAGE = """
        <!DOCTYPE html>
        <html lang="fr"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
        <title>{{TITLE}}</title>
        <style>
        @keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
        @keyframes pulse{0%{box-shadow:0 0 0 0 {{ACCENT}}80}100%{box-shadow:0 0 0 16px {{ACCENT}}00}}
        .rise{animation:rise .7s ease-out both}.d1{animation-delay:.15s}.d2{animation-delay:.3s}
        .cta{animation:pulse 2s ease-out 1.2s 3}
        @media(max-width:620px){.wrap{width:100%!important}.px{padding-left:20px!important;padding-right:20px!important}.col{display:block!important;width:100%!important;padding:0 0 10px!important}}
        @media(prefers-color-scheme:dark){.bg{background:#020617!important}.card{background:#0f172a!important}.t{color:#f1f5f9!important}.m{color:#94a3b8!important}.fact{background:#1e293b!important;border-color:#334155!important}.foot{border-color:#1e293b!important}}
        </style></head>
        <body class="bg" style="margin:0;padding:0;background:#eef2ff">
        <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">{{PREHEADER}}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#eef2ff"><tr><td align="center" style="padding:28px 12px">
        <table role="presentation" class="wrap card" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 18px 50px rgba(15,23,42,.14)">
        <tr><td>{{HEADER}}</td></tr>
        <tr><td class="px" style="padding:30px 36px 4px;font-family:Arial,Helvetica,sans-serif">
          <span class="rise" style="display:inline-block;padding:6px 14px;border-radius:99px;background:{{TINT}};color:{{ACCENT}};font-size:12px;font-weight:bold;letter-spacing:.05em;text-transform:uppercase">{{BADGE}}</span>
          <h1 class="rise d1 t" style="margin:16px 0 8px;font-size:26px;line-height:1.25;color:#0b1220">{{HEADLINE}}</h1>
          <p class="rise d2 m" style="margin:0;font-size:15px;line-height:1.65;color:#475569">{{LEAD}}</p>
        </td></tr>
        <tr><td class="px" style="padding:22px 36px 0;font-family:Arial,Helvetica,sans-serif">{{FACTS}}</td></tr>
        <tr><td class="px" style="padding:4px 36px 0;font-family:Arial,Helvetica,sans-serif">{{STEPS}}</td></tr>
        <tr><td class="px" style="padding:4px 36px 10px;font-family:Arial,Helvetica,sans-serif">{{BUTTON}}
          <p class="m" style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#64748b">{{NOTE}}</p></td></tr>
        <tr><td class="px foot" style="padding:24px 36px 30px;font-family:Arial,Helvetica,sans-serif;border-top:1px solid #e2e8f0">
          <p class="m" style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8"><b>{{AGENCY}}</b><br>{{ADDRESS}}<br>Pour changer l’adresse de réception : Agence → Santé de l’application.</p>
        </td></tr></table></td></tr></table></body></html>""";

    public static String render(Content c) {
        Kind k = c.kind();
        return PAGE.replace("{{ACCENT}}", k.accent).replace("{{TINT}}", k.tint)
                .replace("{{HEADER}}", header(k)).replace("{{FACTS}}", facts(c.facts(), k))
                .replace("{{STEPS}}", steps(k)).replace("{{BUTTON}}", button(c, k))
                .replace("{{TITLE}}", esc(c.headline())).replace("{{PREHEADER}}", esc(c.preheader()))
                .replace("{{BADGE}}", esc(c.badge())).replace("{{HEADLINE}}", esc(c.headline())).replace("{{LEAD}}", esc(c.lead()))
                .replace("{{NOTE}}", esc(c.note())).replace("{{AGENCY}}", esc(c.agencyName())).replace("{{ADDRESS}}", esc(c.agencyAddress()));
    }

    /** The GIF when it ships with the app, otherwise a gradient header: never a broken image */
    private static String header(Kind k) {
        if (banner(k) != null)
            return "<img src=\"cid:banner\" width=\"600\" alt=\"AutoDrive\" style=\"display:block;width:100%;height:auto;border:0\">";
        return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr><td bgcolor=\"" + k.accent
                + "\" style=\"padding:36px;font-family:Arial,Helvetica,sans-serif;font-size:32px;font-weight:bold;color:#ffffff;background:linear-gradient(135deg,#0b1220," + k.accent
                + ")\">Auto<span style=\"color:#c7d2fe\">Drive</span></td></tr></table>";
    }

    private static String facts(List<Fact> f, Kind k) {
        StringBuilder b = new StringBuilder("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\">");
        for (int i = 0; i < f.size(); i += 2) {
            boolean pair = i + 1 < f.size();
            b.append("<tr>").append(cell(f.get(i), pair ? 1 : 2, k, "padding:0 6px 12px 0"));
            if (pair) b.append(cell(f.get(i + 1), 1, k, "padding:0 0 12px 6px"));
            b.append("</tr>");
        }
        return b.append("</table>").toString();
    }

    private static String cell(Fact f, int span, Kind k, String pad) {
        return "<td class=\"col\" width=\"" + (span == 2 ? "100%" : "50%") + "\" colspan=\"" + span + "\" valign=\"top\" style=\"" + pad + "\">"
                + "<table role=\"presentation\" class=\"fact\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid " + k.accent + ";border-radius:12px\"><tr>"
                + "<td style=\"padding:12px 14px;font-family:Arial,Helvetica,sans-serif\">"
                + "<div class=\"m\" style=\"font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#64748b\">" + esc(f.label()) + "</div>"
                + "<div class=\"t\" style=\"margin-top:3px;font-size:15px;font-weight:bold;color:#0b1220\">" + esc(f.value()) + "</div>"
                + "</td></tr></table></td>";
    }

    private static String steps(Kind k) {
        StringBuilder b = new StringBuilder("<table role=\"presentation\" class=\"fact\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:" + k.tint + ";border-radius:14px\"><tr><td style=\"padding:16px 12px\">"
                + "<div class=\"m\" style=\"margin:0 0 12px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:" + k.accent + "\">Prochaines étapes</div>"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>");
        for (int i = 0; i < k.steps.length; i++)
            b.append("<td width=\"33%\" valign=\"top\" align=\"center\" style=\"padding:0 4px;font-family:Arial,Helvetica,sans-serif\">")
                    .append("<div style=\"width:28px;height:28px;line-height:28px;margin:0 auto 6px;border-radius:14px;background:").append(k.accent)
                    .append(";color:#ffffff;font-size:13px;font-weight:bold\">").append(i + 1).append("</div>")
                    .append("<div class=\"m\" style=\"font-size:12px;line-height:1.4;color:#475569\">").append(esc(k.steps[i])).append("</div></td>");
        return b.append("</tr></table></td></tr></table>").toString();
    }

    private static String button(Content c, Kind k) {
        if (c.buttonUrl() == null) return "";
        return "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:22px 0 0\"><tr><td bgcolor=\"" + k.accent + "\" style=\"border-radius:12px\">"
                + "<a class=\"cta\" href=\"" + esc(c.buttonUrl()) + "\" style=\"display:inline-block;padding:15px 32px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:12px;background:" + k.accent + "\">"
                + esc(c.buttonLabel()) + " &rarr;</a></td></tr></table>";
    }

    public static byte[] banner(Kind k) {
        try (InputStream in = MailTemplates.class.getResourceAsStream("/mail/" + k.banner + ".gif")) {
            if (in == null) { log.warn("Bannière e-mail introuvable : /mail/{}.gif (copiez-la dans src/main/resources/mail puis Rebuild)", k.banner); return null; }
            return in.readAllBytes();
        } catch (IOException e) { return null; }
    }

    private static String esc(String s) { return HtmlUtils.htmlEscape(s == null ? "" : s).replace("{{", "&#123;&#123;"); }
}
