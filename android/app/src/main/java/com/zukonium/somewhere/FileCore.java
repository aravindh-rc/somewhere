package com.zukonium.somewhere;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Everything that touches files, with no Android code in it, so it can be tested on any computer
 * (see test/FileCoreTest.java). All paths given by the app are relative to the storage root.
 */
public final class FileCore {

    /** Our bin: a hidden folder on the same storage, so binning is an instant rename. */
    public static final String BIN = ".somewhere-bin";
    static final String PART = ".somewhere-part-";

    public interface Progress {
        void at(long done, long total);
    }

    public static final Progress QUIET = (d, t) -> {};

    /** One file found by the last scan. */
    public static final class Entry {
        public final String path;
        public final long size;
        public final long time;

        Entry(String path, long size, long time) {
            this.path = path;
            this.size = size;
            this.time = time;
        }
    }

    public final File root;
    private final Path rootPath;

    public FileCore(File root) {
        this.root = root;
        this.rootPath = root.toPath().toAbsolutePath().normalize();
    }

    /** Turns an app path into a file, and refuses anything that would leave the storage root. */
    public File at(String rel) throws IOException {
        if (rel == null || rel.indexOf('\0') >= 0) throw new IOException("Bad path");
        Path p = rootPath.resolve(rel.startsWith("/") ? rel.substring(1) : rel).normalize();
        if (!p.startsWith(rootPath)) throw new IOException("Path is outside storage");
        return p.toFile();
    }

    public String rel(File f) {
        return rootPath.relativize(f.toPath().toAbsolutePath().normalize()).toString().replace('\\', '/');
    }

    private static String cleanName(String name) throws IOException {
        if (name == null) throw new IOException("Name is empty");
        String n = name.replace('/', '-').replace("\0", "").trim();
        if (n.isEmpty() || n.equals(".") || n.equals("..")) throw new IOException("That name can’t be used");
        while (n.getBytes(StandardCharsets.UTF_8).length > 250) n = n.substring(0, n.length() / 2) + n.substring(n.length() / 2 + 1);
        return n;
    }

    /** When a file was last changed. File.lastModified() drops the milliseconds on Android, so it would not match the scan. */
    public static long time(File f) {
        try {
            return Files.getLastModifiedTime(f.toPath()).toMillis();
        } catch (IOException e) {
            return 0;
        }
    }

    /** "photo.jpg" becomes "photo (1).jpg" when the name is taken. Nothing is ever overwritten. */
    public static File free(File dir, String name) {
        File f = new File(dir, name);
        int dot = name.lastIndexOf('.');
        String a = dot > 0 ? name.substring(0, dot) : name;
        String e = dot > 0 ? name.substring(dot) : "";
        for (int i = 1; Files.exists(f.toPath(), java.nio.file.LinkOption.NOFOLLOW_LINKS); i++) f = new File(dir, a + " (" + i + ")" + e);
        return f;
    }

    private static void mkdirs(File dir) throws IOException {
        if (!dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException("Can’t create the folder " + dir.getName());
    }

    /* ---------- scan ---------- */

    /** Walks the whole storage. Writes {"dirs":[..],"files":[[dirIndex,"name",size,time],..]} and returns the files. */
    public List<Entry> scan(Writer out) throws IOException {
        final List<Entry> all = new ArrayList<>(4096);
        final List<String> dirs = new ArrayList<>();
        final Map<String, Integer> index = new HashMap<>();
        final StringBuilder rows = new StringBuilder(1 << 16);
        final Path data = rootPath.resolve("Android/data");
        final Path obb = rootPath.resolve("Android/obb");
        final Path bin = rootPath.resolve(BIN);
        final Path safe = rootPath.resolve(SafeCore.DIR);
        Files.walkFileTree(
            rootPath,
            new SimpleFileVisitor<Path>() {
                @Override
                public FileVisitResult preVisitDirectory(Path d, BasicFileAttributes a) {
                    if (d.equals(data) || d.equals(obb) || d.equals(bin) || d.equals(safe)) return FileVisitResult.SKIP_SUBTREE;
                    String r = d.equals(rootPath) ? "" : rootPath.relativize(d).toString();
                    index.put(r, dirs.size());
                    dirs.add(r);
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFile(Path f, BasicFileAttributes a) {
                    if (!a.isRegularFile()) return FileVisitResult.CONTINUE;
                    String name = f.getFileName().toString();
                    if (name.startsWith(PART)) return FileVisitResult.CONTINUE;
                    Path parent = f.getParent();
                    String dir = parent.equals(rootPath) ? "" : rootPath.relativize(parent).toString();
                    Integer d = index.get(dir);
                    if (d == null) return FileVisitResult.CONTINUE;
                    long time = a.lastModifiedTime().toMillis();
                    all.add(new Entry(dir.isEmpty() ? name : dir + "/" + name, a.size(), time));
                    if (rows.length() > 0) rows.append(',');
                    rows.append('[').append(d.intValue()).append(',');
                    quote(rows, name);
                    rows.append(',').append(a.size()).append(',').append(time).append(']');
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFileFailed(Path f, IOException e) {
                    return FileVisitResult.CONTINUE; // a folder we may not read: skip it, keep going
                }

                @Override
                public FileVisitResult postVisitDirectory(Path d, IOException e) {
                    return FileVisitResult.CONTINUE;
                }
            }
        );
        StringBuilder h = new StringBuilder("{\"dirs\":[");
        for (int i = 0; i < dirs.size(); i++) {
            if (i > 0) h.append(',');
            quote(h, dirs.get(i));
        }
        out.append(h).append("],\"files\":[").append(rows).append("]}");
        out.flush();
        return all;
    }

    static void quote(StringBuilder b, String s) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20 || c == 0x2028 || c == 0x2029 || Character.isSurrogate(c)) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        b.append('"');
    }

    /* ---------- move, copy, delete ---------- */

    /** Moves one file. Instant on the same storage; otherwise copied, checked, and only then removed. */
    public File move(File src, File dir, String name) throws IOException {
        if (!src.isFile()) throw new IOException("The file is no longer there");
        mkdirs(dir);
        String n = cleanName(name);
        if (src.getParentFile().equals(dir)) {
            if (src.getName().equals(n)) return src;
            File same = new File(dir, n);
            if (n.equalsIgnoreCase(src.getName()) && same.exists() && Files.isSameFile(same.toPath(), src.toPath())) {
                // changing only capital letters on storage that ignores them
                File mid = free(dir, PART + System.nanoTime());
                Files.move(src.toPath(), mid.toPath());
                Files.move(mid.toPath(), same.toPath());
                return same;
            }
        }
        File to = free(dir, n);
        try {
            Files.move(src.toPath(), to.toPath(), StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            if (!src.isFile()) throw e;
            to = copy(src, dir, n, QUIET);
            if (to.length() != src.length()) {
                to.delete();
                throw new IOException("The copy didn’t match, so the original was kept");
            }
            if (!src.delete()) {
                to.delete();
                throw new IOException("Can’t remove the original");
            }
        }
        return to;
    }

    /** Copies one file under a temporary name first, so a half-finished copy never looks like a real file. */
    public File copy(File src, File dir, String name, Progress p) throws IOException {
        if (!src.isFile()) throw new IOException("The file is no longer there");
        mkdirs(dir);
        String n = cleanName(name);
        long total = src.length();
        if (dir.getUsableSpace() < total + (8L << 20)) throw new IOException("Not enough free space");
        File part = new File(dir, PART + System.nanoTime());
        try {
            try (InputStream in = new FileInputStream(src); OutputStream out = new FileOutputStream(part)) {
                byte[] b = new byte[1 << 18];
                long done = 0;
                for (int r; (r = in.read(b)) > 0; ) {
                    out.write(b, 0, r);
                    p.at(done += r, total);
                }
            }
            if (part.length() != total) throw new IOException("The copy is incomplete");
            part.setLastModified(src.lastModified());
            File to = free(dir, n);
            Files.move(part.toPath(), to.toPath());
            return to;
        } finally {
            if (part.exists()) part.delete();
        }
    }

    public void erase(File f) throws IOException {
        if (f.isDirectory()) throw new IOException("That is a folder");
        if (Files.exists(f.toPath(), java.nio.file.LinkOption.NOFOLLOW_LINKS)) Files.delete(f.toPath());
    }

    public void makeDir(String rel) throws IOException {
        mkdirs(at(rel));
    }

    public void renameDir(String from, String to) throws IOException {
        File a = at(from);
        File b = at(to);
        if (a.equals(root) || b.equals(root)) throw new IOException("That folder can’t be changed");
        if (!a.isDirectory()) throw new IOException("The folder is no longer there");
        if (b.toPath().startsWith(a.toPath()) && !b.equals(a)) throw new IOException("A folder can’t go inside itself");
        boolean caseOnly = a.getPath().equalsIgnoreCase(b.getPath());
        if (b.exists() && !caseOnly) throw new IOException("A folder with that name is already there");
        mkdirs(b.getParentFile());
        if (caseOnly) {
            File mid = free(a.getParentFile(), PART + System.nanoTime());
            Files.move(a.toPath(), mid.toPath());
            Files.move(mid.toPath(), b.toPath());
        } else Files.move(a.toPath(), b.toPath());
        followBin(rel(a) + "/", rel(b) + "/");
    }

    /** Files in the bin go back to the renamed folder, not to one with the old name. */
    private void followBin(String from, String to) {
        File[] l = new File(root, BIN).listFiles();
        if (l != null) for (File box : l) try {
            Path note = new File(box, "from").toPath();
            if (!Files.isRegularFile(note)) continue;
            String[] n = new String(Files.readAllBytes(note), StandardCharsets.UTF_8).split("\n", 2);
            if (n.length == 2 && n[1].startsWith(from)) Files.write(note, (n[0] + "\n" + to + n[1].substring(from.length())).getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            /* the old note still works */
        }
    }

    /** Removes a folder only where it is empty. Any file still inside stays, with the folders that lead to it. */
    public boolean removeEmpty(File dir) {
        if (dir.equals(root) || !dir.isDirectory()) return false;
        File[] l = dir.listFiles();
        if (l == null) return false;
        for (File f : l) if (f.isDirectory() && !Files.isSymbolicLink(f.toPath())) removeEmpty(f);
        return dir.delete(); // fails by itself when something is left
    }

    /* ---------- bin ---------- */

    /** Moves a file to the bin. The note next to it remembers where it came from. Returns the bin id. */
    public String bin(File f) throws IOException {
        if (!f.isFile()) throw new IOException("The file is no longer there");
        File home = new File(root, BIN);
        mkdirs(home);
        File no = new File(home, ".nomedia");
        if (!no.exists()) no.createNewFile();
        String id;
        File box;
        do {
            id = Long.toString(System.currentTimeMillis(), 36) + "-" + Integer.toString((int) (Math.random() * 1679615), 36);
            box = new File(home, id);
        } while (box.exists());
        mkdirs(box);
        try {
            File note = new File(box, "from");
            Files.write(note.toPath(), (System.currentTimeMillis() + "\n" + rel(f)).getBytes(StandardCharsets.UTF_8));
            move(f, new File(box, "file"), f.getName());
            return id;
        } catch (IOException e) {
            new File(box, "from").delete();
            new File(box, "file").delete();
            box.delete();
            throw e;
        }
    }

    public File binned(String id) throws IOException {
        if (id == null || !id.matches("[a-z0-9-]+")) throw new IOException("Bad bin id");
        File[] l = new File(new File(new File(root, BIN), id), "file").listFiles();
        if (l == null || l.length != 1) throw new IOException("The file is no longer in the bin");
        return l[0];
    }

    public File restore(String id, File dir, String name) throws IOException {
        File to = move(binned(id), dir, name);
        dropBox(id);
        return to;
    }

    public void eraseBinned(String id) throws IOException {
        erase(binned(id));
        dropBox(id);
    }

    private void dropBox(String id) {
        File box = new File(new File(root, BIN), id);
        new File(box, "from").delete();
        new File(box, "file").delete();
        box.delete();
    }

    /** [["id","original/path",binnedAt,size,time],..] read from the bin itself, so it survives lost settings. */
    public String bins() {
        StringBuilder b = new StringBuilder("[");
        File[] l = new File(root, BIN).listFiles();
        if (l != null) for (File box : l) {
            if (!box.isDirectory()) continue;
            try {
                File f = binned(box.getName());
                String[] n = new String(Files.readAllBytes(new File(box, "from").toPath()), StandardCharsets.UTF_8).split("\n", 2);
                if (b.length() > 1) b.append(',');
                b.append('[');
                quote(b, box.getName());
                b.append(',');
                quote(b, n[1]);
                b.append(',').append(Long.parseLong(n[0])).append(',').append(f.length()).append(',').append(f.lastModified()).append(']');
            } catch (Exception e) {
                /* an unreadable box is left alone */
            }
        }
        return b.append(']').toString();
    }

    /* ---------- zip ---------- */

    public File zip(List<File> files, List<String> names, File dir, String name, Progress p) throws IOException {
        mkdirs(dir);
        long total = 0, done = 0;
        for (File f : files) total += f.length();
        File part = new File(dir, PART + System.nanoTime());
        Map<String, Integer> used = new HashMap<>();
        try {
            try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(part), 1 << 18))) {
                byte[] b = new byte[1 << 17];
                for (int i = 0; i < files.size(); i++) {
                    File f = files.get(i);
                    String n = names.get(i);
                    Integer k = used.get(n);
                    used.put(n, k == null ? 1 : k + 1);
                    if (k != null) {
                        int dot = n.lastIndexOf('.');
                        n = dot > n.lastIndexOf('/') + 1 ? n.substring(0, dot) + " (" + k + ")" + n.substring(dot) : n + " (" + k + ")";
                    }
                    ZipEntry e = new ZipEntry(n);
                    e.setTime(f.lastModified());
                    // photos, videos and archives are already compressed
                    if (n.toLowerCase().matches(".*\\.(jpe?g|png|webp|heic|mp4|mkv|mov|mp3|m4a|zip|apk|rar|7z)$")) z.setLevel(1);
                    else z.setLevel(6);
                    z.putNextEntry(e);
                    try (InputStream in = new FileInputStream(f)) {
                        for (int r; (r = in.read(b)) > 0; ) {
                            z.write(b, 0, r);
                            p.at(done += r, total);
                        }
                    }
                    z.closeEntry();
                }
            }
            File to = free(dir, cleanName(name));
            Files.move(part.toPath(), to.toPath());
            return to;
        } finally {
            if (part.exists()) part.delete();
        }
    }

    /** What is inside a zip that can only be read from start to end. Sizes may be unknown (-1). */
    public static List<String[]> zipList(InputStream in, int most) throws IOException {
        List<String[]> out = new ArrayList<>();
        try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(in, 1 << 16))) {
            for (ZipEntry x; out.size() < most && (x = z.getNextEntry()) != null; ) if (!x.isDirectory()) out.add(new String[] { x.getName(), "" + x.getSize() });
        } catch (java.util.zip.ZipException | IllegalArgumentException e) {
            throw new IOException("This zip is damaged or can’t be read");
        }
        return out;
    }

    /** What is inside a zip, without extracting it: {name, size in bytes or -1}. */
    public static List<String[]> zipList(File zip, int most) throws IOException {
        List<String[]> out = new ArrayList<>();
        try (java.util.zip.ZipFile z = new java.util.zip.ZipFile(zip)) {
            for (java.util.Enumeration<? extends ZipEntry> e = z.entries(); e.hasMoreElements() && out.size() < most; ) {
                ZipEntry x = e.nextElement();
                if (!x.isDirectory()) out.add(new String[] { x.getName(), "" + x.getSize() });
            }
        } catch (java.util.zip.ZipException | IllegalArgumentException e) {
            throw new IOException("This zip is damaged or can’t be read");
        }
        return out;
    }

    /* Extracts into a new folder. Entries that try to escape that folder are refused. */
    public File unzip(File zip, File parent, Progress p) throws IOException {
        String n = zip.getName();
        int dot = n.lastIndexOf('.');
        File dir = free(parent, dot > 0 ? n.substring(0, dot) : n + " files");
        mkdirs(dir);
        Path base = dir.toPath().toAbsolutePath().normalize();
        long total = zip.length();
        long[] seen = { 0 };
        boolean ok = false;
        int count = 0;
        try {
            InputStream raw = new BufferedInputStream(new FileInputStream(zip), 1 << 17) {
                @Override
                public synchronized int read(byte[] b, int o, int l) throws IOException {
                    int r = super.read(b, o, l);
                    if (r > 0) p.at(Math.min(total, seen[0] += r), total);
                    return r;
                }
            };
            try (ZipInputStream z = new ZipInputStream(raw)) {
                byte[] b = new byte[1 << 17];
                for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                    Path t = base.resolve(e.getName().replace('\\', '/')).normalize();
                    if (!t.startsWith(base)) throw new IOException("This zip is not safe to open");
                    count++;
                    File f = t.toFile();
                    if (e.isDirectory()) {
                        mkdirs(f);
                        continue;
                    }
                    mkdirs(f.getParentFile());
                    f = free(f.getParentFile(), f.getName());
                    long left = dir.getUsableSpace() - (100L << 20);
                    try (OutputStream out = new BufferedOutputStream(new FileOutputStream(f), 1 << 17)) {
                        for (int r; (r = z.read(b)) > 0; ) {
                            if ((left -= r) < 0) throw new IOException("Not enough free space");
                            out.write(b, 0, r);
                        }
                    }
                    if (e.getTime() > 0) f.setLastModified(e.getTime());
                }
            }
            if (count == 0) throw new IOException("This zip is empty or can’t be read");
            ok = true;
            return dir;
        } finally {
            if (!ok) wipe(dir);
        }
    }

    /** Only for folders this class has just made itself. */
    private static void wipe(File dir) {
        File[] l = dir.listFiles();
        if (l != null) for (File f : l) if (f.isDirectory() && !Files.isSymbolicLink(f.toPath())) wipe(f); else f.delete();
        dir.delete();
    }

    /* ---------- fingerprints ---------- */

    /** Groups files with identical content. Size first, then a sample, then every byte. */
    public Map<String, String> duplicates(List<Entry> all, Map<String, String> known, Progress p) {
        Map<Long, List<Entry>> bySize = new HashMap<>();
        for (Entry e : all) if (e.size >= 1024) bySize.computeIfAbsent(e.size, k -> new ArrayList<>()).add(e);
        Map<String, String> out = new HashMap<>();
        List<List<Entry>> groups = new ArrayList<>();
        int total = 0, done = 0;
        for (List<Entry> g : bySize.values()) if (g.size() > 1) {
            groups.add(g);
            total += g.size();
        }
        for (List<Entry> g : groups) {
            Map<String, List<Entry>> bySample = new HashMap<>();
            for (Entry e : g) {
                p.at(++done, total);
                String k = known.get(key(e));
                try {
                    if (k != null) out.put(e.path, k);
                    else k = sample(at(e.path));
                    bySample.computeIfAbsent(k.substring(0, 16), x -> new ArrayList<>()).add(e);
                } catch (IOException x) {
                    /* skip */
                }
            }
            for (Map.Entry<String, List<Entry>> s : bySample.entrySet()) if (s.getValue().size() > 1) for (Entry e : s.getValue()) if (!out.containsKey(e.path)) try {
                out.put(e.path, s.getKey() + full(at(e.path)));
            } catch (IOException x) {
                /* skip */
            }
        }
        return out;
    }

    public static String key(Entry e) {
        return e.path + "|" + e.size + "|" + e.time;
    }

    private static String hex(byte[] b, int n) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < n; i++) s.append(Character.forDigit((b[i] >> 4) & 15, 16)).append(Character.forDigit(b[i] & 15, 16));
        return s.toString();
    }

    private static MessageDigest sha() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    static String sample(File f) throws IOException {
        MessageDigest d = sha();
        try (java.io.RandomAccessFile r = new java.io.RandomAccessFile(f, "r")) {
            long n = r.length();
            byte[] b = new byte[1 << 16];
            for (long o : new long[] { 0, n / 2, Math.max(0, n - b.length) }) {
                r.seek(o);
                int k = r.read(b);
                if (k > 0) d.update(b, 0, k);
            }
        }
        return hex(d.digest(), 8);
    }

    static String full(File f) throws IOException {
        MessageDigest d = sha();
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[1 << 18];
            for (int r; (r = in.read(b)) > 0; ) d.update(b, 0, r);
        }
        return hex(d.digest(), 24);
    }

    /** 64 ones and zeros that stay nearly the same for near-identical photos. */
    public static String looks(int[] grey, int w, int h) {
        long[] s = new long[72];
        int[] c = new int[72];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int k = (y * 8 / h) * 9 + x * 9 / w;
            s[k] += grey[y * w + x];
            c[k]++;
        }
        StringBuilder b = new StringBuilder(64);
        for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) {
            int k = y * 9 + x;
            b.append((double) s[k] / Math.max(1, c[k]) > (double) s[k + 1] / Math.max(1, c[k + 1]) ? '1' : '0');
        }
        return b.toString();
    }

    /** How much fine detail there is. Low means blurry. */
    public static double sharpness(int[] p, int w, int h) {
        double s = 0, q = 0;
        int n = 0;
        for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) {
            int i = y * w + x;
            double v = 4.0 * p[i] - p[i - 1] - p[i + 1] - p[i - w] - p[i + w];
            s += v;
            q += v * v;
            n++;
        }
        return n == 0 ? 0 : q / n - (s / n) * (s / n);
    }
}
