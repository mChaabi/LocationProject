package com.example.locationBackEnd.service;

import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;

public final class MailTemplates {
    private MailTemplates() {}

    public enum Kind {
        RESERVATION("banner-reservation", "#6366f1", "#eef2ff"),
        DOCUMENT("banner-document", "#d97706", "#fef3c7"),
        STATE("banner-state", "#059669", "#d1fae5");
        public final String banner, accent, tint;
        Kind(String banner, String accent, String tint) { this.banner = banner; this.accent = accent; this.tint = tint; }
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
        .rise{animation:rise .7s ease-out both}.d1{animation-delay:.15s}.d2{animation-delay:.3s}.d3{animation-delay:.45s}
        .cta{animation:pulse 2s ease-out 1.2s 3}
        @media(max-width:620px){.wrap{width:100%!important}.px{padding-left:20px!important;padding-right:20px!important}}
        @media(prefers-color-scheme:dark){.bg{background:#020617!important}.card{background:#0f172a!important}.t{color:#f1f5f9!important}.m{color:#94a3b8!important}.fact{background:#1e293b!important;border-color:#334155!important}}
        </style></head>
        <body class="bg" style="margin:0;padding:0;background:#eef2ff">
        <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">{{PREHEADER}}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#eef2ff"><tr><td align="center" style="padding:28px 12px">
        <table role="presentation" class="wrap card" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 18px 50px rgba(15,23,42,.14)">
        <tr><td><img src="cid:banner" width="600" alt="AutoDrive" style="display:block;width:100%;height:auto;border:0"></td></tr>
        <tr><td class="px" style="padding:30px 36px 6px;font-family:Arial,Helvetica,sans-serif">
        <span class="rise" style="display:inline-block;padding:6px 14px;border-radius:99px;background:{{TINT}};color:{{ACCENT}};font-size:12px;font-weight:bold;letter-spacing:.05em;text-transform:uppercase">{{BADGE}}</span>
        <h1 class="rise d1 t" style="margin:16px 0 8px;font-size:26px;line-height:1.25;color:#0b1220">{{HEADLINE}}</h1>
        <p class="rise d2 m" style="margin:0;font-size:15px;line-height:1.65;color:#475569">{{LEAD}}</p>
        </td></tr>
        <tr><td class="px" style="padding:20px 36px 4px;font-family:Arial,Helvetica,sans-serif">{{FACTS}}</td></tr>
        <tr><td class="px" align="left" style="padding:4px 36px 8px;font-family:Arial,Helvetica,sans-serif">{{BUTTON}}
        <p class="m" style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#64748b">{{NOTE}}</p></td></tr>
        <tr><td class="px" style="padding:24px 36px 30px;font-family:Arial,Helvetica,sans-serif;border-top:1px solid #e2e8f0">
        <p class="m" style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8"><b>{{AGENCY}}</b><br>{{ADDRESS}}<br>Vous recevez ce message parce que vous administrez cette agence sur AutoDrive.<br>Pour changer l’adresse de réception : Agence → Santé de l’application.</p>
        </td></tr></table></td></tr></table></body></html>""";

    public static String render(Content c) {
        Kind k = c.kind();
        StringBuilder facts = new StringBuilder("<table role=\"presentation\" class=\"fact rise d3\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px\">");
        for (Fact f : c.facts()) {
            facts.append("<tr><td width=\"38%\" style=\"padding:11px 16px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0\">").append(esc(f.label()))
                    .append("</td><td class=\"t\" style=\"padding:11px 16px;font-size:14px;font-weight:bold;color:#0b1220;border-bottom:1px solid #e2e8f0\">").append(esc(f.value())).append("</td></tr>");
        }
        facts.append("</table>");
        String button = c.buttonUrl() == null ? "" :
                "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:22px 0 0\"><tr><td bgcolor=\"" + k.accent + "\" style=\"border-radius:12px\">"
                        + "<a class=\"cta\" href=\"" + esc(c.buttonUrl()) + "\" style=\"display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:12px;background:" + k.accent + "\">"
                        + esc(c.buttonLabel()) + "</a></td></tr></table>";
        return PAGE.replace("{{ACCENT}}", k.accent).replace("{{TINT}}", k.tint)
                .replace("{{TITLE}}", esc(c.headline())).replace("{{PREHEADER}}", esc(c.preheader()))
                .replace("{{BADGE}}", esc(c.badge())).replace("{{HEADLINE}}", esc(c.headline())).replace("{{LEAD}}", esc(c.lead()))
                .replace("{{FACTS}}", facts.toString()).replace("{{BUTTON}}", button).replace("{{NOTE}}", esc(c.note()))
                .replace("{{AGENCY}}", esc(c.agencyName())).replace("{{ADDRESS}}", esc(c.agencyAddress()));
    }

    public static byte[] banner(Kind k) {
        try (InputStream in = MailTemplates.class.getResourceAsStream("/mail/" + k.banner + ".gif")) {
            return in == null ? null : in.readAllBytes();
        } catch (IOException e) { return null; }
    }

    private static String esc(String s) { return HtmlUtils.htmlEscape(s == null ? "" : s); }
}
