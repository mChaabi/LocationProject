package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContractView;
import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.CharsetEncoder;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
public class ContractPdfService {

    public record Assets(byte[] logo, byte[] stamp, byte[] agencySignature, byte[] clientSignature) {}

    private static final Color NAVY = new Color(11, 18, 32), INDIGO = new Color(79, 70, 229), VIOLET = new Color(124, 58, 237), PINK = new Color(236, 72, 153),
            INK = new Color(15, 23, 42), MUTED = new Color(100, 116, 139), LINE = new Color(226, 232, 240), SOFT = new Color(248, 250, 252), TINT = new Color(238, 242, 255),
            GREEN = new Color(5, 150, 105), GREEN_BG = new Color(209, 250, 229), AMBER = new Color(180, 83, 9), AMBER_BG = new Color(254, 243, 199),
            LIGHT = new Color(199, 210, 254), WHITE = Color.WHITE;
    private static final DateTimeFormatter D = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public byte[] render(ContractView v, Assets a) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document doc = new Document(PageSize.A4, 40, 40, 46, 56);
            PdfWriter w = PdfWriter.getInstance(doc, out);
            w.setPageEvent(new Frame(v.number(), v.signed()));
            doc.open();
            banner(doc, v, a);
            parties(doc, v);
            journey(doc, v);
            price(doc, v);
            conditions(doc, v);
            signatures(doc, v, a);
            doc.close();
            return out.toByteArray();
        } catch (DocumentException | IOException e) {
            throw new IllegalStateException("Génération du PDF impossible", e);
        }
    }

    // ---- blocks --------------------------------------------------------------------------

    private void banner(Document doc, ContractView v, Assets a) throws DocumentException, IOException {
        PdfPTable t = new PdfPTable(new float[] { 1.1f, 2.9f, 1.8f });
        t.setWidthPercentage(100);

        PdfPCell logo = fill(NAVY, 14);
        logo.setVerticalAlignment(Element.ALIGN_MIDDLE);
        if (a.logo() != null) logo.addElement(image(a.logo(), 70, 46));
        else logo.addElement(para(v.agency().name() == null || v.agency().name().isBlank() ? "A" : v.agency().name().substring(0, 1).toUpperCase(), 30, true, WHITE, 0));
        t.addCell(logo);

        PdfPCell name = fill(NAVY, 14);
        name.setVerticalAlignment(Element.ALIGN_MIDDLE);
        name.addElement(para(v.agency().name(), 18, true, WHITE, 0));
        name.addElement(para(join(v.agency().address(), v.agency().phone(), v.agency().email()), 8, false, LIGHT, 3));
        t.addCell(name);

        PdfPCell right = fill(NAVY, 14);
        right.setHorizontalAlignment(Element.ALIGN_RIGHT);
        Paragraph l1 = para("CONTRAT DE LOCATION", 7.5f, true, LIGHT, 0); l1.setAlignment(Element.ALIGN_RIGHT);
        Paragraph l2 = para(v.number(), 14, true, WHITE, 2); l2.setAlignment(Element.ALIGN_RIGHT);
        Paragraph l3 = para("Établi le " + v.date().format(D), 8, false, LIGHT, 2); l3.setAlignment(Element.ALIGN_RIGHT);
        right.addElement(l1); right.addElement(l2); right.addElement(l3);
        t.addCell(right);
        doc.add(t);

        PdfPTable badge = new PdfPTable(1);
        badge.setWidthPercentage(100);
        PdfPCell b = fill(v.signed() ? GREEN_BG : AMBER_BG, 6);
        Paragraph bp = para(v.signed() ? "SIGNÉ ÉLECTRONIQUEMENT" + (v.signedAt() != null ? " LE " + v.signedAt().format(DT) : "") : "APERÇU : CONTRAT NON SIGNÉ", 8, true, v.signed() ? GREEN : AMBER, 0);
        bp.setAlignment(Element.ALIGN_CENTER);
        b.addElement(bp);
        badge.addCell(b);
        doc.add(badge);
    }

    private void parties(Document doc, ContractView v) throws DocumentException {
        PdfPTable t = new PdfPTable(new float[] { 1, 0.06f, 1 });
        t.setWidthPercentage(100);
        t.setSpacingBefore(14);
        t.addCell(card("LE LOCATAIRE", INDIGO, kv(true,
                "Nom", v.client().name(), "Téléphone", v.client().phone(), "E-mail", v.client().email(),
                "Adresse", v.driver().address(), "Permis n°", v.driver().licenseNumber(),
                "Né(e) le", v.driver().birthDate() == null ? null : v.driver().birthDate().format(D))));
        t.addCell(gap());
        t.addCell(card("LE LOUEUR", VIOLET, kv(false,
                "Société", v.agency().name(), "Adresse", v.agency().address(), "Téléphone", v.agency().phone(),
                "E-mail", v.agency().email(), "Informations", v.agency().extra())));
        doc.add(t);
    }

    private void journey(Document doc, ContractView v) throws DocumentException {
        doc.add(section("VÉHICULE ET PÉRIODE"));
        PdfPTable t = new PdfPTable(new float[] { 2.5f, 1.25f, 0.8f, 1.25f });
        t.setWidthPercentage(100);

        PdfPCell car = fill(TINT, 12);
        car.addElement(para("VÉHICULE", 7, true, INDIGO, 0));
        car.addElement(para(v.vehicle().name(), 15, true, INK, 2));
        car.addElement(para(join(v.vehicle().color(), String.valueOf(v.vehicle().year()), v.vehicle().gearbox()), 8.5f, false, MUTED, 3));
        t.addCell(car);
        t.addCell(dateBox("DÉPART", v.rental().start().format(D)));

        PdfPCell mid = fill(WHITE, 8);
        mid.setVerticalAlignment(Element.ALIGN_MIDDLE);
        Paragraph days = para(v.rental().days() + " jour(s)", 8.5f, true, INDIGO, 0); days.setAlignment(Element.ALIGN_CENTER);
        Paragraph arrow = para("-----  >", 10, true, LIGHT, 2); arrow.setAlignment(Element.ALIGN_CENTER);
        mid.addElement(days); mid.addElement(arrow);
        t.addCell(mid);
        t.addCell(dateBox("RETOUR", v.rental().end().format(D)));

        PdfPCell opt = fill(SOFT, 8);
        opt.setColspan(4);
        opt.addElement(new Paragraph(s("Options : " + (v.rental().extras().isBlank() ? "aucune" : v.rental().extras())), f(8.5f, false, MUTED)));
        t.addCell(opt);
        doc.add(t);
    }

    private void price(Document doc, ContractView v) throws DocumentException {
        doc.add(section("PRIX"));
        PdfPTable t = new PdfPTable(new float[] { 3, 1.4f });
        t.setWidthPercentage(58);
        t.setHorizontalAlignment(Element.ALIGN_RIGHT);
        priceRow(t, "Sous-total", money(v.pricing().subtotal()), MUTED, INK, false);
        if (v.pricing().discount() > 0)
            priceRow(t, "Remises" + (v.pricing().promoCode() != null ? " (code " + v.pricing().promoCode() + ")" : ""), "-" + money(v.pricing().discount()), GREEN, GREEN, false);
        PdfPCell l = fill(NAVY, 10), r = fill(NAVY, 10);
        l.addElement(para("TOTAL À PAYER", 10, true, WHITE, 0));
        Paragraph tot = para(money(v.pricing().total()), 14, true, WHITE, 0); tot.setAlignment(Element.ALIGN_RIGHT);
        r.addElement(tot);
        t.addCell(l); t.addCell(r);
        priceRow(t, "Dépôt de garantie (remise des clés)", money(v.deposit()), MUTED, INK, false);
        doc.add(t);
    }

    private void conditions(Document doc, ContractView v) throws DocumentException {
        doc.add(section("CONDITIONS GÉNÉRALES"));
        List<String> c = v.clauses();
        int half = (c.size() + 1) / 2;
        PdfPTable t = new PdfPTable(new float[] { 1, 0.05f, 1 });
        t.setWidthPercentage(100);
        t.addCell(clauseColumn(c.subList(0, half), 1));
        t.addCell(gap());
        t.addCell(clauseColumn(c.subList(half, c.size()), half + 1));
        doc.add(t);
    }

    private void signatures(Document doc, ContractView v, Assets a) throws DocumentException, IOException {
        doc.add(section("SIGNATURES"));
        PdfPTable t = new PdfPTable(new float[] { 1, 0.06f, 1 });
        t.setWidthPercentage(100);
        t.setKeepTogether(true);

        PdfPCell left = sigBox("LE LOCATAIRE : lu et approuvé", INDIGO);
        if (a.clientSignature() != null) {
            left.addElement(image(a.clientSignature(), 190, 70));
            if (v.signedAt() != null) left.addElement(para("Signé électroniquement le " + v.signedAt().format(DT), 7.5f, false, MUTED, 4));
        } else left.addElement(para("Signature : ________________", 8, false, MUTED, 40));
        t.addCell(left);
        t.addCell(gap());

        PdfPCell right = sigBox("LE LOUEUR", VIOLET);
        if (a.stamp() != null) right.addElement(image(a.stamp(), 110, 80));
        if (a.agencySignature() != null) right.addElement(image(a.agencySignature(), 130, 60));
        t.addCell(right);
        doc.add(t);
    }

    // ---- building blocks -----------------------------------------------------------------

    private static PdfPCell card(String title, Color accent, PdfPTable inner) {
        PdfPCell c = new PdfPCell();
        c.setBackgroundColor(SOFT);
        c.setBorder(Rectangle.TOP);
        c.setBorderWidthTop(3);
        c.setBorderColorTop(accent);
        c.setPadding(10);
        c.addElement(para(title, 8, true, accent, 0));
        c.addElement(inner);
        return c;
    }
    private static PdfPCell dateBox(String label, String date) {
        PdfPCell c = fill(SOFT, 12);
        c.addElement(para(label, 7, true, MUTED, 0));
        c.addElement(para(date, 13, true, INK, 3));
        return c;
    }
    private static PdfPCell clauseColumn(List<String> items, int start) {
        PdfPCell c = new PdfPCell();
        c.setBorder(Rectangle.NO_BORDER);
        int i = start;
        for (String s : items) {
            Paragraph p = new Paragraph();
            p.add(new Chunk(i++ + ".  ", f(8, true, INDIGO)));
            p.add(new Chunk(s(s), f(8, false, INK)));
            p.setAlignment(Element.ALIGN_JUSTIFIED);
            p.setSpacingAfter(4);
            c.addElement(p);
        }
        return c;
    }
    private static PdfPCell sigBox(String title, Color accent) {
        PdfPCell c = new PdfPCell();
        c.setMinimumHeight(118);
        c.setPadding(10);
        c.setBorderColor(LINE);
        c.setBorderWidthTop(3);
        c.setBorderColorTop(accent);
        c.addElement(para(title, 8, true, accent, 0));
        return c;
    }
    private static void priceRow(PdfPTable t, String label, String value, Color lc, Color vc, boolean bold) {
        PdfPCell a = cell(label, f(9, bold, lc));
        PdfPCell b = cell(value, f(9.5f, true, vc));
        b.setHorizontalAlignment(Element.ALIGN_RIGHT);
        t.addCell(a); t.addCell(b);
    }
    /** key/value rows: an empty value is skipped, or shown as a line to fill by hand */
    private static PdfPTable kv(boolean handFill, String... pairs) {
        PdfPTable t = new PdfPTable(new float[] { 1.1f, 2f });
        t.setWidthPercentage(100);
        for (int i = 0; i < pairs.length; i += 2) {
            boolean empty = pairs[i + 1] == null || pairs[i + 1].isBlank();
            if (empty && !handFill) continue;
            t.addCell(cell(pairs[i], f(8, false, MUTED)));
            t.addCell(cell(empty ? "______________" : pairs[i + 1], f(9.5f, true, INK)));
        }
        return t;
    }
    private static PdfPTable section(String title) {
        PdfPTable t = new PdfPTable(1);
        t.setWidthPercentage(100);
        t.setSpacingBefore(16);
        t.setSpacingAfter(6);
        PdfPCell c = new PdfPCell(new Phrase(s(title), f(9, true, INDIGO)));
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(LINE);
        c.setBorderWidthBottom(1.2f);
        c.setPaddingBottom(5);
        t.addCell(c);
        return t;
    }
    private static PdfPCell fill(Color bg, float pad) {
        PdfPCell c = new PdfPCell();
        c.setBackgroundColor(bg);
        c.setBorder(Rectangle.NO_BORDER);
        c.setPadding(pad);
        return c;
    }
    private static PdfPCell gap() { PdfPCell c = new PdfPCell(); c.setBorder(Rectangle.NO_BORDER); return c; }
    private static PdfPCell cell(String text, Font font) {
        PdfPCell c = new PdfPCell(new Phrase(s(text), font));
        c.setBorder(Rectangle.NO_BORDER);
        c.setPaddingTop(3);
        c.setPaddingBottom(3);
        return c;
    }
    private static Font f(float size, boolean bold, Color c) {
        return FontFactory.getFont(bold ? FontFactory.HELVETICA_BOLD : FontFactory.HELVETICA, size, Font.NORMAL, c);
    }
    private static Paragraph para(String text, float size, boolean bold, Color c, float before) {
        Paragraph p = new Paragraph(s(text), f(size, bold, c));
        p.setSpacingBefore(before);
        return p;
    }
    private static Image image(byte[] data, float w, float h) throws DocumentException, IOException {
        Image img = Image.getInstance(data);
        img.scaleToFit(w, h);
        return img;
    }
    private static String money(double v) { return String.format(Locale.FRANCE, "%.2f €", v); }
    private static String join(String... parts) {
        return Arrays.stream(parts).filter(p -> p != null && !p.isBlank()).collect(Collectors.joining("  ·  "));
    }
    /** Helvetica supports Windows-1252 only: replace anything else */
    private static String s(String in) {
        if (in == null) return "";
        CharsetEncoder enc = Charset.forName("windows-1252").newEncoder();
        StringBuilder b = new StringBuilder();
        for (char c : in.replace("\u1D49", "e").toCharArray()) {
            if (Character.isSurrogate(c)) continue;
            b.append(enc.canEncode(c) ? c : '?');
        }
        return b.toString();
    }

    /** On every page: color stripe, watermark when unsigned, footer with "Page n / N" */
    private static class Frame extends PdfPageEventHelper {
        private final String number;
        private final boolean signed;
        private PdfTemplate total;
        private BaseFont bf;

        Frame(String number, boolean signed) { this.number = number; this.signed = signed; }

        @Override public void onOpenDocument(PdfWriter w, Document d) {
            total = w.getDirectContent().createTemplate(24, 12);
            try { bf = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, false); } catch (Exception e) { throw new ExceptionConverter(e); }
        }
        @Override public void onEndPage(PdfWriter w, Document d) {
            PdfContentByte cb = w.getDirectContent();
            float pw = d.getPageSize().getWidth(), ph = d.getPageSize().getHeight();
            Color[] stripe = { INDIGO, VIOLET, PINK };
            for (int i = 0; i < 3; i++) { cb.setColorFill(stripe[i]); cb.rectangle(pw / 3 * i, ph - 6, pw / 3, 6); cb.fill(); }

            if (!signed) {
                cb.saveState();
                PdfGState g = new PdfGState();
                g.setFillOpacity(0.07f);
                cb.setGState(g);
                cb.beginText();
                cb.setFontAndSize(bf, 96);
                cb.setColorFill(AMBER);
                cb.showTextAligned(Element.ALIGN_CENTER, "APERCU", pw / 2, ph / 2 - 30, 38);
                cb.endText();
                cb.restoreState();
            }

            float y = d.bottom() - 26;
            cb.setColorStroke(LINE);
            cb.setLineWidth(0.6f);
            cb.moveTo(d.left(), y + 14);
            cb.lineTo(d.right(), y + 14);
            cb.stroke();
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("Contrat " + number, f(7.5f, false, MUTED)), d.left(), y, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_RIGHT, new Phrase("Page " + w.getPageNumber() + " / ", f(7.5f, false, MUTED)), d.right() - 10, y, 0);
            cb.addTemplate(total, d.right() - 10, y);
        }
        @Override public void onCloseDocument(PdfWriter w, Document d) {
            total.beginText();
            total.setFontAndSize(bf, 7.5f);
            total.setColorFill(MUTED);
            total.setTextMatrix(0, 0);
            total.showText(String.valueOf(w.getPageNumber() - 1));
            total.endText();
        }
    }
}