import com.zukonium.somewhere.FileCore;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;

/** Run with: tools/test.sh  (needs only Java, no Android) */
public class FileCoreTest {
    static int n = 0;
    static void ok(boolean b, String what) { n++; if (!b) throw new AssertionError("FAILED: " + what); }
    static void fails(Callable c, String what) { n++; try { c.call(); } catch (IOException e) { return; } catch (Exception e) { throw new AssertionError(what + ": " + e); } throw new AssertionError("Should have been refused: " + what); }
    interface Callable { void call() throws Exception; }
    static File put(File r, String p, String s) throws IOException { File f = new File(r, p); f.getParentFile().mkdirs(); Files.write(f.toPath(), s.getBytes("UTF-8")); return f; }
    static String read(File f) throws IOException { return new String(Files.readAllBytes(f.toPath()), "UTF-8"); }

    public static void main(String[] a) throws Exception {
        File r = Files.createTempDirectory("sw").toFile(); FileCore c = new FileCore(r);
        put(r, "DCIM/Camera/a.jpg", "aaa"); put(r, "DCIM/Camera/b \"q\" ☀️\n.jpg", "bbb"); put(r, "Documents/.hidden/x.txt", "xx"); put(r, "Android/data/com.app/secret", "no"); put(r, "top.txt", "t"); new File(r, "Empty/Inner").mkdirs();
        StringWriter w = new StringWriter(); List<FileCore.Entry> l = c.scan(w);
        ok(l.size() == 4, "scan finds 4 files, got " + l.size()); ok(w.toString().contains("Empty/Inner") && !w.toString().contains("secret"), "empty folders listed, Android/data skipped"); ok(w.toString().contains("\\\"q\\\"") && w.toString().contains("\\u000a"), "names are escaped");
        try (Writer o = new OutputStreamWriter(new FileOutputStream(a[0]), "UTF-8")) { o.write(w.toString()); }
        // moves never overwrite
        put(r, "Documents/a.jpg", "other"); File m = c.move(c.at("DCIM/Camera/a.jpg"), c.at("Documents"), "a.jpg");
        ok(m.getName().equals("a (1).jpg") && read(m).equals("aaa") && read(c.at("Documents/a.jpg")).equals("other"), "move keeps both files");
        ok(!c.at("DCIM/Camera/a.jpg").exists(), "move removes the original"); m = c.move(m, c.at("New/Deep"), "z.jpg"); ok(m.exists(), "move creates folders");
        m = c.move(m, m.getParentFile(), "Z.jpg"); ok(m.getName().equals("Z.jpg") && m.getParentFile().list().length == 1, "capital letters can change");
        File k = c.copy(m, m.getParentFile(), "Z.jpg", FileCore.QUIET); ok(k.getName().equals("Z (1).jpg") && k.lastModified() == m.lastModified(), "copy keeps the date and gets a new name");
        fails(() -> c.move(c.at("nope.txt"), c.at("Documents"), "n"), "moving a missing file"); fails(() -> c.at("../../etc/passwd"), "path outside storage"); fails(() -> c.at("DCIM/../../x"), "sneaky path"); fails(() -> c.move(c.at("top.txt"), r, ".."), "bad name");
        File s = c.move(c.at("top.txt"), r, "a/b.txt"); ok(s.getName().equals("a-b.txt"), "slash in a name is replaced");
        // bin
        String id = c.bin(c.at("Documents/a.jpg")); ok(!c.at("Documents/a.jpg").exists() && read(c.binned(id)).equals("other"), "bin holds the file"); ok(c.bins().contains("Documents/a.jpg"), "bin remembers where it came from");
        w = new StringWriter(); for (FileCore.Entry e : c.scan(w)) ok(!e.path.contains(FileCore.BIN), "bin is not scanned");
        put(r, "Documents/a.jpg", "newer"); File b = c.restore(id, c.at("Documents"), "a.jpg"); ok(b.getName().equals("a (1).jpg") && read(b).equals("other") && read(c.at("Documents/a.jpg")).equals("newer"), "restore never overwrites"); ok(c.bins().equals("[]"), "bin is empty after restore");
        id = c.bin(b); c.eraseBinned(id); ok(c.bins().equals("[]"), "erase from bin"); final String gone = id; fails(() -> c.binned(gone), "erased file"); fails(() -> c.binned("../x"), "bad bin id"); fails(() -> c.bin(c.at("Documents")), "binning a folder"); fails(() -> c.erase(c.at("Documents")), "erasing a folder");
        // folders
        put(r, "Work/One/g.txt", "g"); String gb = c.bin(c.at("Work/One/g.txt")); File zz = c.zip(java.util.Collections.singletonList(put2(r, "in.txt")), java.util.Collections.singletonList("a/in.txt"), r, "l.zip", FileCore.QUIET); ok(FileCore.zipList(zz, 9).get(0)[0].equals("a/in.txt"), "zip contents listed"); zz.delete();
        put(r, "Work/One/f.txt", "f"); c.renameDir("Work", "Job"); ok(c.at("Job/One/f.txt").exists() && !c.at("Work").exists(), "folder renamed"); ok(c.bins().contains("Job/One/g.txt"), "binned files follow a renamed folder"); c.eraseBinned(gb); c.renameDir("Job", "job"); ok(c.at("job/One/f.txt").exists(), "folder capital letters");
        fails(() -> c.renameDir("job", "job/In"), "folder into itself"); fails(() -> c.renameDir("job", "Documents"), "folder over another"); fails(() -> c.renameDir("", "x"), "renaming the storage root");
        new File(r, "job/Empty/E2").mkdirs(); c.removeEmpty(c.at("job")); ok(c.at("job/One/f.txt").exists() && !c.at("job/Empty").exists(), "only empty folders go"); ok(!c.removeEmpty(r), "root is never removed");
        // zip
        put(r, "Z/one.txt", "one"); put(r, "Z/In/two.txt", "two"); File z = c.zip(Arrays.asList(c.at("Z/one.txt"), c.at("Z/In/two.txt"), c.at("Z/one.txt")), Arrays.asList("one.txt", "In/two.txt", "one.txt"), c.at("Z"), "pack.zip", FileCore.QUIET);
        File u = c.unzip(z, c.at("Z"), FileCore.QUIET); ok(u.getName().equals("pack") && read(new File(u, "In/two.txt")).equals("two") && read(new File(u, "one (1).txt")).equals("one"), "zip and unzip"); File u2 = c.unzip(z, c.at("Z"), FileCore.QUIET); ok(u2.getName().equals("pack (1)"), "second unzip gets its own folder");
        File evil = new File(r, "evil.zip"); try (ZipOutputStream o = new ZipOutputStream(new FileOutputStream(evil))) { o.putNextEntry(new ZipEntry("../../boom.txt")); o.write(1); o.closeEntry(); } fails(() -> c.unzip(evil, c.at("Z"), FileCore.QUIET), "unsafe zip"); ok(!new File(r, "Z/evil").exists(), "failed unzip leaves nothing"); final File bad = put(r, "bad.zip", "not a zip"); fails(() -> c.unzip(bad, c.at("Z"), FileCore.QUIET), "broken zip");
        // duplicates
        String big = String.join("", Collections.nCopies(90000, "0123456789")); put(r, "D/x", big); put(r, "D/y", big); put(r, "D/z", big.substring(0, 300000) + "X" + big.substring(300001)); List<FileCore.Entry> all = c.scan(new StringWriter()); Map<String, String> d = c.duplicates(all, new HashMap<>(), FileCore.QUIET);
        ok(d.get("D/x").equals(d.get("D/y")), "copies share a fingerprint"); ok(!d.get("D/x").equals(d.get("D/z")), "one changed byte is not a copy");
        Map<String, String> known = new HashMap<>(); for (FileCore.Entry e : all) if (d.containsKey(e.path)) known.put(FileCore.key(e), d.get(e.path)); ok(c.duplicates(all, known, FileCore.QUIET).equals(d), "remembered fingerprints give the same answer"); known.keySet().removeIf(x -> x.startsWith("D/y")); ok(c.duplicates(all, known, FileCore.QUIET).equals(d), "a new copy matches a remembered file");
        // pictures
        int W = 240, H = 320; int[] p = new int[W * H], q = new int[W * H], f = new int[W * H]; Random g = new Random(1); for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { p[y * W + x] = (int) (128 + 90 * Math.sin(x / 19.0) * Math.cos(y / 23.0)) + g.nextInt(20); f[y * W + x] = (int) (128 + 90 * Math.sin(x / 19.0) * Math.cos(y / 23.0)); q[y * W + x] = Math.min(255, p[y * W + x] + 12); }
        String h1 = FileCore.looks(p, W, H), h2 = FileCore.looks(q, W, H); int diff = 0; for (int i = 0; i < 64; i++) if (h1.charAt(i) != h2.charAt(i)) diff++; ok(h1.length() == 64 && diff <= 3, "brighter copy still looks alike"); ok(FileCore.sharpness(p, W, H) > 28 && FileCore.sharpness(f, W, H) < 28, "blur is measured");
        System.out.println(n + " checks passed");
    }
    static File put2(File r, String p) throws Exception { put(r, p, "in"); return new File(r, p); }
}
