package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContractView;
import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.CharsetEncoder;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
public class ContractPdfService {

    public record Assets(byte[] logo, byte[] stamp, byte[] agencySignature, byte[] clientSignature) {}

    private static final Color INK = new Color(11, 18, 32), BRAND = new Color(79, 70, 229),
            MUTED = new Color(100, 116, 139), LINE = new Color(226, 232, 240), RED = new Color(185, 28, 28);
    private static final DateTimeFormatter D = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public byte[] render(ContractView v, Assets a) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document doc = new Document(PageSize.A4, 42, 42, 40, 56);
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            writer.setPageEvent(new Footer(v.number()));
            doc.open();

            header(doc, v, a);
            if (!v.signed()) doc.add(para("APERÇU : CONTRAT NON SIGNÉ", 8, true, RED, 6));
            doc.add(para("CONTRAT DE LOCATION N° " + v.number(), 15, true, INK, 10));
            doc.add(para("Établi le " + v.date().format(D), 8.5f, false, MUTED, 2));

            PdfPTable parties = new PdfPTable(2);
            parties.setWidthPercentage(100);
            parties.setSpacingBefore(10);
            parties.addCell(block("LE LOCATAIRE", kv(
                    "Nom", v.client().name(), "Téléphone", v.client().phone(), "E-mail", v.client().email(),
                    "Adresse", blank(v.driver().address()), "Permis n°", blank(v.driver().licenseNumber()),
                    "Né(e) le", v.driver().birthDate() == null ? blank(null) : v.driver().birthDate().format(D))));
            parties.addCell(block("LE LOUEUR", kv(
                    "Société", v.agency().name(), "Adresse", v.agency().address(), "Téléphone", v.agency().phone(),
                    "E-mail", v.agency().email(), "Informations", v.agency().extra())));
            doc.add(parties);

            doc.add(section("VÉHICULE ET PÉRIODE"));
            PdfPTable vr = new PdfPTable(2);
            vr.setWidthPercentage(100);
            vr.addCell(block(null, kv("Véhicule", v.vehicle().name(), "Couleur", v.vehicle().color(),
                    "Année", String.valueOf(v.vehicle().year()), "Boîte", v.vehicle().gearbox())));
            vr.addCell(block(null, kv("Du", v.rental().start().format(D), "Au", v.rental().end().format(D),
                    "Durée", v.rental().days() + " jour(s)", "Options", v.rental().extras().isBlank() ? "Aucune" : v.rental().extras())));
            doc.add(vr);

            doc.add(section("PRIX"));
            PdfPTable pt = new PdfPTable(new float[] { 3, 1.4f });
            pt.setWidthPercentage(62);
            pt.setHorizontalAlignment(Element.ALIGN_RIGHT);
            pt.setSpacingBefore(4);
            row(pt, "Sous-total", money(v.pricing().subtotal()), false);
            if (v.pricing().discount() > 0)
                row(pt, "Remises" + (v.pricing().promoCode() != null ? " (code " + v.pricing().promoCode() + ")" : ""),
                        "-" + money(v.pricing().discount()), false);
            row(pt, "TOTAL À PAYER", money(v.pricing().total()), true);
            row(pt, "Dépôt de garantie (remise des clés)", money(v.deposit()), false);
            doc.add(pt);

            doc.add(section("CONDITIONS GÉNÉRALES"));
            int i = 1;
            for (String clause : v.clauses()) {
                Paragraph p = para(i++ + ". " + clause, 8.5f, false, INK, 3);
                p.setAlignment(Element.ALIGN_JUSTIFIED);
                doc.add(p);
            }

            signatures(doc, v, a);
            doc.close();
            return out.toByteArray();
        } catch (DocumentException | IOException e) {
            throw new IllegalStateException("Génération du PDF impossible", e);
        }
    }

    private void header(Document doc, ContractView v, Assets a) throws DocumentException, IOException {
        PdfPTable t = new PdfPTable(new float[] { 1.1f, 3.4f });
        t.setWidthPercentage(100);
        PdfPCell logo = noBorder();
        if (a.logo() != null) logo.addElement(image(a.logo(), 90, 56));
        t.addCell(logo);
        PdfPCell info = noBorder();
        info.addElement(para(v.agency().name(), 16, true, INK, 0));
        info.addElement(para(join(v.agency().address(), v.agency().phone(), v.agency().email()), 8.5f, false, MUTED, 2));
        t.addCell(info);
        doc.add(t);
    }

    private void signatures(Document doc, ContractView v, Assets a) throws DocumentException, IOException {
        doc.add(section("SIGNATURES"));
        PdfPTable t = new PdfPTable(2);
        t.setWidthPercentage(100);
        t.setSpacingBefore(8);
        t.setKeepTogether(true);

        PdfPCell left = box();
        left.addElement(para("LE LOCATAIRE : lu et approuvé", 8.5f, true, INK, 0));
        if (a.clientSignature() != null) {
            left.addElement(image(a.clientSignature(), 190, 70));
            left.addElement(para("Signé électroniquement le " + v.signedAt().format(DT), 7.5f, false, MUTED, 4));
        }
        t.addCell(left);

        PdfPCell right = box();
        right.addElement(para("LE LOUEUR", 8.5f, true, INK, 0));
        if (a.stamp() != null) right.addElement(image(a.stamp(), 110, 80));
        if (a.agencySignature() != null) right.addElement(image(a.agencySignature(), 130, 60));
        t.addCell(right);
        doc.add(t);
    }

    // ---- helpers -------------------------------------------------------------------------

    private static Font f(float size, boolean bold, Color c) {
        return FontFactory.getFont(bold ? FontFactory.HELVETICA_BOLD : FontFactory.HELVETICA, size, Font.NORMAL, c);
    }
    private static Paragraph para(String text, float size, boolean bold, Color c, float before) {
        Paragraph p = new Paragraph(s(text), f(size, bold, c));
        p.setSpacingBefore(before);
        return p;
    }
    private static PdfPTable section(String title) {
        PdfPTable t = new PdfPTable(1);
        t.setWidthPercentage(100);
        t.setSpacingBefore(14);
        t.setSpacingAfter(4);
        PdfPCell c = new PdfPCell(new Phrase(s(title), f(9, true, BRAND)));
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(BRAND);
        c.setPaddingBottom(4);
        t.addCell(c);
        return t;
    }
    private static PdfPTable kv(String... pairs) {
        PdfPTable t = new PdfPTable(new float[] { 1.2f, 2f });
        t.setWidthPercentage(100);
        for (int i = 0; i < pairs.length; i += 2) {
            t.addCell(cell(pairs[i], f(8.5f, false, MUTED)));
            t.addCell(cell(pairs[i + 1], f(9.5f, true, INK)));
        }
        return t;
    }
    private static PdfPCell cell(String text, Font font) {
        PdfPCell c = new PdfPCell(new Phrase(s(text), font));
        c.setBorder(Rectangle.NO_BORDER);
        c.setPaddingTop(3);
        c.setPaddingBottom(3);
        return c;
    }
    private static PdfPCell block(String title, PdfPTable inner) {
        PdfPCell c = new PdfPCell();
        c.setBorderColor(LINE);
        c.setPadding(8);
        if (title != null) c.addElement(para(title, 8, true, BRAND, 0));
        c.addElement(inner);
        return c;
    }
    private static void row(PdfPTable t, String label, String value, boolean strong) {
        PdfPCell a = cell(label, f(strong ? 10 : 9, strong, strong ? INK : MUTED));
        PdfPCell b = cell(value, f(strong ? 11 : 9, strong, INK));
        b.setHorizontalAlignment(Element.ALIGN_RIGHT);
        t.addCell(a);
        t.addCell(b);
    }
    private static PdfPCell noBorder() { PdfPCell c = new PdfPCell(); c.setBorder(Rectangle.NO_BORDER); return c; }
    private static PdfPCell box() { PdfPCell c = new PdfPCell(); c.setMinimumHeight(120); c.setPadding(8); c.setBorderColor(LINE); return c; }
    private static Image image(byte[] data, float w, float h) throws DocumentException, IOException {
        Image img = Image.getInstance(data);
        img.scaleToFit(w, h);
        return img;
    }
    private static String blank(String v) { return v == null || v.isBlank() ? "________________" : v; }
    private static String money(double v) { return String.format(Locale.FRANCE, "%.2f €", v); }
    private static String join(String... parts) {
        return Arrays.stream(parts).filter(p -> p != null && !p.isBlank()).collect(Collectors.joining(" · "));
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

    private static class Footer extends PdfPageEventHelper {
        private final String number;
        Footer(String number) { this.number = number; }
        @Override public void onEndPage(PdfWriter w, Document d) {
            Phrase p = new Phrase("Contrat " + number + " · page " + w.getPageNumber(), f(7.5f, false, MUTED));
            ColumnText.showTextAligned(w.getDirectContent(), Element.ALIGN_CENTER, p, (d.right() + d.left()) / 2, d.bottom() - 20, 0);
        }
    }
}