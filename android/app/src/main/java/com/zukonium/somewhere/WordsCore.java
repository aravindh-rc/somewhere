package com.zukonium.somewhere;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * The words found inside files, and searching them. No Android code here, so it can be tested on any computer
 * (test/WordsCoreTest.java). Reading pictures and PDFs is done by TextFinder; this class reads text and Office files itself.
 */
public final class WordsCore {

    /** Letters kept per file. Enough for a long report, and keeps the list small. */
    static final int MOST = 120_000;
    /** Between the pages of a document. */
    static final char PAGE = '\f';

    private static final Set<String> PICTURE = set("jpg jpeg png webp heic heif bmp gif avif");
    private static final Set<String> OFFICE = set("docx docm dotx xlsx xlsm pptx pptm ppsx odt ods odp epub");
    private static final Set<String> TEXT = set("txt text md csv tsv log json jsonl xml html htm xhtml mhtml ini cfg conf srt vtt yml yaml rtf ics vcf eml tex nfo java py js ts css kt c cpp h sh php sql gradle properties");

    public interface Open {
        InputStream open() throws IOException;
    }

    public static final class Hit {

        public final String path, text;
        public final int page;
        final int rank;
        final long time;

        Hit(String path, int page, String text, int rank, long time) {
            this.path = path;
            this.page = page;
            this.text = text;
            this.rank = rank;
            this.time = time;
        }
    }

    private static final class Entry {

        final long size, time;
        final String text;
        private String low;

        Entry(long size, long time, String text) {
            this.size = size;
            this.time = time;
            this.text = text;
        }

        String low() {
            if (low == null) low = lower(text);
            return low;
        }
    }

    private final File file;
    private final Map<String, Entry> all = new HashMap<>();
    private boolean loaded = false, changed = false;

    public WordsCore(File file) {
        this.file = file;
    }

    private static Set<String> set(String s) {
        return new HashSet<>(Arrays.asList(s.split(" ")));
    }

    static String ext(String n) {
        int dot = n.lastIndexOf('.');
        return dot <= n.lastIndexOf('/') + 1 ? "" : n.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    /** "picture", "pdf", "office", "text", or "" when there are no words to look for. */
    public static String kind(String name) {
        String e = ext(name);
        return PICTURE.contains(e) ? "picture" : e.equals("pdf") ? "pdf" : OFFICE.contains(e) ? "office" : TEXT.contains(e) ? "text" : "";
    }

    private static boolean worth(FileCore.Entry e) {
        String k = kind(e.path), p = "/" + e.path.toLowerCase(Locale.ROOT);
        if (k.isEmpty() || e.size == 0 || k.equals("picture") && e.size < 3000) return false;
        return !p.contains("/.thumbnails/") && !p.contains("/.thumbs/") && !p.contains("/cache/") && !p.contains("/.cache/") && !p.contains("stickers/") && !p.contains("/.trash");
    }

    /* ---------- the list on disk: one line for each file ---------- */

    public synchronized void load() {
        if (loaded) return;
        loaded = true;
        int lines = 0;
        if (file.isFile()) try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8), 1 << 16)) {
            for (String s; (s = r.readLine()) != null; ) {
                String[] c = s.split("\t", -1);
                if (c.length != 4) continue; // cut short when the phone switched off
                lines++;
                try {
                    all.put(plain(c[0]), new Entry(Long.parseLong(c[1]), Long.parseLong(c[2]), plain(c[3])));
                } catch (NumberFormatException e) {
                    /* skip this one */
                }
            }
        } catch (IOException e) {
            /* files are simply read again */
        }
        if (lines > all.size() + 200) changed = true;
    }

    private static String line(String path, Entry e) {
        return safe(path) + "\t" + e.size + "\t" + e.time + "\t" + safe(e.text) + "\n";
    }

    private static String safe(String s) {
        return s.replace("\\", "\\\\").replace("\n", "\\n").replace("\t", "\\t").replace("\r", "\\r").replace("\f", "\\f");
    }

    private static String plain(String s) {
        if (s.indexOf('\\') < 0) return s;
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c != '\\' || i + 1 == s.length()) {
                b.append(c);
                continue;
            }
            char d = s.charAt(++i);
            b.append(d == 'n' ? '\n' : d == 't' ? '\t' : d == 'r' ? '\r' : d == 'f' ? '\f' : d);
        }
        return b.toString();
    }

    /** Writes the list again without what was removed. */
    public synchronized void tidy() throws IOException {
        if (!changed) return;
        File part = new File(file.getPath() + ".part");
        try (Writer w = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(part), StandardCharsets.UTF_8), 1 << 16)) {
            for (Map.Entry<String, Entry> e : all.entrySet()) w.write(line(e.getKey(), e.getValue()));
        }
        Files.move(part.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING);
        changed = false;
    }

    public synchronized void add(String path, long size, long time, String text) throws IOException {
        load();
        Entry e = new Entry(size, time, squeeze(text));
        all.put(path, e);
        if (changed) return; // written with the next tidy()
        try (Writer w = new OutputStreamWriter(new FileOutputStream(file, true), StandardCharsets.UTF_8)) {
            w.write(line(path, e));
        }
    }

    /** Call tidy() afterwards, so nothing of it stays on the disk. */
    public synchronized void forget(String path) {
        load();
        if (all.remove(path) != null) changed = true;
    }

    public synchronized void moved(String from, String to) {
        load();
        Entry e = all.remove(from);
        if (e == null) return;
        all.put(to, e);
        changed = true;
    }

    public synchronized void movedDir(String from, String to) {
        load();
        for (String p : new ArrayList<>(all.keySet())) if (p.startsWith(from + "/")) moved(p, to + p.substring(from.length()));
    }

    public synchronized void clear() throws IOException {
        all.clear();
        loaded = true;
        changed = false;
        Files.deleteIfExists(file.toPath());
        Files.deleteIfExists(new File(file.getPath() + ".part").toPath());
    }

    /** The words of a file, or null when it hasn't been read since it last changed. */
    public synchronized String known(String path, long size, long time) {
        load();
        Entry e = all.get(path);
        return e == null || e.size != size || e.time != time ? null : e.text;
    }

    /**
     * Compares with what is on the phone now. Forgets files that are gone, follows files that were moved or renamed, and
     * returns what still has to be read: documents first, then screenshots and scans, then photos. Newest first.
     */
    public synchronized List<FileCore.Entry> todo(List<FileCore.Entry> now) throws IOException {
        load();
        if (now.isEmpty()) return new ArrayList<>(); // more likely a storage that couldn't be read than an empty phone
        Set<String> there = new HashSet<>();
        List<FileCore.Entry> l = new ArrayList<>();
        for (FileCore.Entry e : now) if (worth(e)) {
            there.add(e.path);
            if (known(e.path, e.size, e.time) == null) l.add(e);
        }
        Map<String, String> lost = new HashMap<>();
        for (Map.Entry<String, Entry> e : all.entrySet()) if (!there.contains(e.getKey())) lost.put(e.getValue().size + "|" + e.getValue().time + "|" + ext(e.getKey()), e.getKey());
        if (!lost.isEmpty()) for (FileCore.Entry e : new ArrayList<>(l)) {
            String old = lost.remove(e.size + "|" + e.time + "|" + ext(e.path));
            if (old == null) continue;
            moved(old, e.path);
            l.remove(e);
        }
        if (all.keySet().retainAll(there)) changed = true;
        tidy();
        Map<FileCore.Entry, Integer> rank = new HashMap<>();
        for (FileCore.Entry e : l) rank.put(e, !kind(e.path).equals("picture") ? 0 : e.path.toLowerCase(Locale.ROOT).matches(".*(screenshot|scan|document).*") ? 1 : 2);
        l.sort((a, b) -> rank.get(a).equals(rank.get(b)) ? Long.compare(b.time, a.time) : rank.get(a) - rank.get(b));
        return l;
    }

    /* ---------- searching ---------- */

    /** Keeps the length, so a place in one is the same place in the other. */
    static String lower(String s) {
        char[] c = s.toCharArray();
        for (int i = 0; i < c.length; i++) c[i] = Character.toLowerCase(c[i]);
        return new String(c);
    }

    /** Where a word is. The start of a word counts more; a short one has to be at the start. */
    private static int find(String t, String w, boolean start) {
        for (int i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (!start || i == 0 || !Character.isLetterOrDigit(t.charAt(i - 1)) || !Character.isLetterOrDigit(w.charAt(0))) return i;
        return -1;
    }

    /** Files that hold every word of the question. Whole phrases first, then newest. */
    public synchronized List<Hit> search(String question, int most) {
        load();
        List<Hit> out = new ArrayList<>();
        String q = lower(question).trim().replaceAll("\\s+", " ");
        if (q.length() < 2) return out;
        String[] words = q.split(" ");
        for (Map.Entry<String, Entry> x : all.entrySet()) {
            Entry e = x.getValue();
            if (e.text.isEmpty()) continue;
            String t = e.low();
            int at = find(t, q, true), rank = 0;
            if (at < 0) {
                rank = 1;
                for (String w : words) {
                    int i = find(t, w, true);
                    if (i < 0 && w.length() > 3) {
                        i = find(t, w, false);
                        if (i >= 0) rank = 2;
                    }
                    if (i < 0) {
                        at = -1;
                        break;
                    }
                    if (at < 0 || i < at) at = i;
                }
                if (at < 0) continue;
            }
            int page = 0;
            for (int i = 0; i < at; i++) if (t.charAt(i) == PAGE) page++;
            out.add(new Hit(x.getKey(), page, around(e.text, at), rank, e.time));
        }
        out.sort((a, b) -> a.rank != b.rank ? a.rank - b.rank : Long.compare(b.time, a.time));
        return out.size() > most ? new ArrayList<>(out.subList(0, most)) : out;
    }

    private static String around(String t, int at) {
        int a = Math.max(0, at - 28), b = Math.min(t.length(), at + 110);
        while (a > 0 && a < at && !Character.isWhitespace(t.charAt(a - 1))) a++;
        return (a > 0 ? "…" : "") + t.substring(a, b).replaceAll("\\s+", " ").trim() + (b < t.length() ? "…" : "");
    }

    static String squeeze(String s) {
        String t = s.replace("\u0000", "").replaceAll("[ \\t\\u00a0]+", " ").replaceAll(" ?[\\r\\n]+ ?(\\n ?)*", "\n").trim();
        if (t.length() <= MOST) return t;
        int end = Character.isHighSurrogate(t.charAt(MOST - 1)) ? MOST - 1 : MOST;
        return t.substring(0, end);
    }

    /* ---------- text and Office files ---------- */

    public static String read(String name, Open source) throws IOException {
        String e = ext(name);
        return squeeze(OFFICE.contains(e) ? office(e, source) : text(e, source));
    }

    private static byte[] some(InputStream in, int most) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[1 << 14];
        for (int n; o.size() < most && (n = in.read(b, 0, Math.min(b.length, most - o.size()))) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    private static String text(String e, Open source) throws IOException {
        byte[] b;
        try (InputStream in = source.open()) {
            b = some(in, 600_000);
        }
        Charset c = StandardCharsets.UTF_8;
        if (b.length > 1 && (b[0] & 255) == 0xff && (b[1] & 255) == 0xfe) c = StandardCharsets.UTF_16LE;
        else if (b.length > 1 && (b[0] & 255) == 0xfe && (b[1] & 255) == 0xff) c = StandardCharsets.UTF_16BE;
        else for (int i = 0; i < Math.min(b.length, 4000); i++) if (b[i] == 0) return ""; // not text, whatever its name says
        String t = new String(b, c);
        if (t.startsWith("\ufeff")) t = t.substring(1);
        if (c == StandardCharsets.UTF_8 && t.indexOf('\ufffd') >= 0 && t.indexOf('\ufffd') < t.length() - 2) t = new String(b, Charset.forName("windows-1252"));
        if (e.matches("html?|xhtml|mhtml")) return tags(t.replaceAll("(?is)<(script|style)\\b.*?</\\1>", " "), true);
        if (e.equals("rtf")) return t.replaceAll("(?s)\\{\\\\(\\*|fonttbl|colortbl|stylesheet|info|pict)[^{}]*(\\{[^{}]*\\}[^{}]*)*\\}", " ").replaceAll("\\\\(par|line|tab)\\b ?", "\n").replaceAll("\\\\'[0-9a-f]{2}", " ").replaceAll("\\\\[a-z]+-?\\d* ?|[{}]", "");
        return t;
    }

    private static final int INSIDE = 24 << 20;

    private static String office(String e, Open source) throws IOException {
        // Slides and chapters are stored in any order, so they are put in order by name first
        Map<String, String> parts = new TreeMap<>((a, b) -> a.length() != b.length() && a.replaceAll("\\d+", "").equals(b.replaceAll("\\d+", "")) ? a.length() - b.length() : a.compareTo(b));
        String want = e.startsWith("doc") || e.startsWith("dot") ? "word/(document|footnotes|comments|header\\d*|footer\\d*)\\.xml" : e.startsWith("xls") ? "xl/sharedStrings\\.xml|xl/worksheets/sheet\\d+\\.xml|xl/workbook\\.xml" : e.startsWith("pp") ? "ppt/(slides/slide|notesSlides/notesSlide)\\d+\\.xml" : e.equals("epub") ? ".*\\.x?html?" : "content\\.xml";
        int room = MOST * 2;
        long seen = 0;
        try (ZipInputStream z = new ZipInputStream(source.open())) {
            for (ZipEntry x; room > 0 && seen < INSIDE && (x = z.getNextEntry()) != null; ) {
                if (x.isDirectory() || !x.getName().matches(want)) continue;
                byte[] b = some(z, INSIDE);
                seen += b.length;
                String t = new String(b, StandardCharsets.UTF_8);
                if (e.startsWith("xls")) t = x.getName().contains("worksheets") ? cells(t) : x.getName().endsWith("workbook.xml") ? names(t) : tags(t, false);
                else t = tags(e.equals("epub") ? t.replaceAll("(?is)<(script|style)\\b.*?</\\1>", " ") : t, e.equals("epub"));
                t = squeeze(t);
                room -= t.length();
                parts.put(x.getName(), t);
            }
        } catch (java.util.zip.ZipException | IllegalArgumentException ex) {
            throw new IOException("This file is damaged or locked with a password");
        }
        boolean pages = e.startsWith("pp") || e.equals("epub");
        StringBuilder o = new StringBuilder();
        for (Map.Entry<String, String> p : parts.entrySet()) if (!p.getValue().isEmpty()) o.append(o.length() == 0 ? "" : pages && !p.getKey().contains("notes") ? "\f" : "\n").append(p.getValue());
        return o.toString();
    }

    /** Numbers and typed-in text. Shared texts are only numbers here and are left out; they have a list of their own. */
    private static String cells(String t) {
        StringBuilder o = new StringBuilder();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(?s)<c\\b([^>]*[^/])?>(.*?)</c>|</row>").matcher(t);
        while (m.find() && o.length() < MOST) {
            if (m.group(2) == null) o.append('\n');
            else if (m.group(1) == null || !m.group(1).contains("t=\"s\"")) o.append(tags(m.group(2).replaceAll("(?s)<f\\b.*?</f>", ""), false)).append(' ');
        }
        return o.toString();
    }

    private static String names(String t) {
        StringBuilder o = new StringBuilder();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("<sheet\\b[^>]*\\bname=\"([^\"]*)\"").matcher(t);
        while (m.find()) o.append(letters(m.group(1))).append('\n');
        return o.toString();
    }

    /** Takes the tags out. Ends of paragraphs, rows and headings become new lines; bold words inside a sentence stay together. */
    static String tags(String t, boolean html) {
        StringBuilder o = new StringBuilder(t.length() / 3 + 16);
        for (int i = 0; i < t.length(); ) {
            int a = t.indexOf('<', i);
            if (a < 0) a = t.length();
            o.append(html ? t.substring(i, a).replaceAll("\\s+", " ") : t.substring(i, a));
            int b = t.indexOf('>', a);
            if (b < 0) break;
            String n = t.substring(a + 1, Math.min(b, a + 24)).toLowerCase(Locale.ROOT);
            if (n.matches("(?s)/(w:p|a:p|text:p|text:h|si|table:table-row|p|h\\d|li|tr|div|title|blockquote|pre)\\b.*|(br|w:br|a:br|text:line-break|hr)\\b.*")) o.append('\n');
            else if (n.matches("(?s)(w:tab|text:tab|text:s)\\b.*|/(td|th|table:table-cell)\\b.*")) o.append(' ');
            i = b + 1;
        }
        return letters(o.toString());
    }

    private static String letters(String s) {
        if (s.indexOf('&') < 0) return s;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("&#(x?)([0-9a-fA-F]{1,6});").matcher(s);
        StringBuffer o = new StringBuffer();
        while (m.find()) {
            int c;
            try {
                c = Integer.parseInt(m.group(2), m.group(1).isEmpty() ? 10 : 16);
            } catch (NumberFormatException e) {
                c = ' ';
            }
            m.appendReplacement(o, java.util.regex.Matcher.quoteReplacement(Character.isValidCodePoint(c) && c > 0 ? new String(Character.toChars(c)) : " "));
        }
        m.appendTail(o);
        return o.toString().replace("&nbsp;", " ").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&rsquo;", "’").replace("&amp;", "&");
    }
}
