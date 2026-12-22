import com.zukonium.somewhere.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/** Tests the safe folder: nothing is lost, nothing is readable without the PIN, damage is noticed. */
public class SafeCoreTest {
    static int n = 0;
    static void ok(boolean c, String what) { n++; if (!c) throw new AssertionError("FAILED: " + what); }
    interface Try { void go() throws Exception; }
    static String fails(Try t) { try { t.go(); return null; } catch (Exception e) { return e.getClass().getSimpleName() + ": " + e.getMessage(); } }
    static File put(File r, String p, byte[] b) throws IOException { File f = new File(r, p); f.getParentFile().mkdirs(); Files.write(f.toPath(), b); return f; }
    static byte[] rnd(int n, int seed) { byte[] b = new byte[n]; new Random(seed).nextBytes(b); return b; }
    static File[] sealed(File r) { return new File(r, SafeCore.DIR).listFiles((d, x) -> x.endsWith(".safe")); }
    static boolean holds(File d, byte[] what) throws IOException { for (File f : d.listFiles()) { byte[] b = Files.readAllBytes(f.toPath()); outer: for (int i = 0; i + what.length <= b.length; i++) { for (int j = 0; j < what.length; j++) if (b[i + j] != what[j]) continue outer; return true; } } return false; }

    public static void main(String[] a) throws Exception {
        // scrypt against the published examples (RFC 7914, section 12)
        java.lang.reflect.Method s = SafeCore.class.getDeclaredMethod("scrypt", byte[].class, byte[].class, int.class, int.class, int.class, int.class); s.setAccessible(true);
        ok(hex((byte[]) s.invoke(null, "password".getBytes(), "NaCl".getBytes(), 1024, 8, 16, 64)).startsWith("fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b373162"), "scrypt example 2");
        ok(hex((byte[]) s.invoke(null, "pleaseletmein".getBytes(), "SodiumChloride".getBytes(), 16384, 8, 1, 64)).startsWith("7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2"), "scrypt example 3");

        File r = Files.createTempDirectory("safe").toFile(); FileCore core = new FileCore(r); SafeCore v = new SafeCore(r, 8);
        ok(!v.exists() && !v.isOpen(), "nothing at first"); v.create("123456"); ok(v.exists() && v.isOpen(), "created and open"); ok(fails(() -> v.create("000000")) != null, "never replaces a safe folder");
        // every size around the edges of a piece
        int[] sizes = { 0, 1, 65535, 65536, 65537, 131072, 1234567 }; Map<String, byte[]> all = new HashMap<>(); List<String> ids = new ArrayList<>();
        for (int k : sizes) { byte[] b = rnd(k, k); File f = put(r, "DCIM/Trip ü/f" + k + ".bin", b); f.setLastModified(1700000000000L + k * 1000L); SafeCore.Item i = v.put(f, "DCIM/Trip ü/f" + k + ".bin", "work,fav", FileCore.QUIET); ids.add(i.id); all.put(i.id, b); ok(!f.exists(), "the original is gone after locking, " + k); }
        ok(v.list().size() == sizes.length && v.unreadable() == 0, "all listed");
        byte[] secret = "the quick brown secret text".getBytes(); File t = put(r, "Documents/diary secret name.txt", secret); String tid = v.put(t, "Documents/diary secret name.txt", "", FileCore.QUIET).id; File d = new File(r, SafeCore.DIR);
        ok(!holds(d, secret) && !holds(d, "diary".getBytes()) && !holds(d, "Documents".getBytes()) && !holds(d, "123456".getBytes()), "no text, name, folder or PIN can be read in the locked files");
        // locked
        v.lock(); ok(!v.isOpen() && fails(() -> v.list()) != null && fails(() -> v.read(tid)) != null, "closed after locking"); ok(fails(() -> v.open("123457")).startsWith("WrongPin") && !v.isOpen(), "a wrong PIN is refused"); ok(fails(() -> v.put(put(r, "x.txt", secret), "x.txt", "", FileCore.QUIET)) != null && new File(r, "x.txt").exists(), "nothing goes in while locked"); v.open("123456"); ok(v.list().size() == sizes.length + 1, "the right PIN opens it");
        // a new install
        SafeCore w = new SafeCore(r, 8); ok(w.exists() && !w.isOpen(), "a new install finds the folder, locked"); w.open("123456"); SafeCore.Item g = w.item(ids.get(6)); ok(g.name.equals("f1234567.bin") && g.path.equals("DCIM/Trip ü") && g.note.equals("work,fav") && g.time == 1700000000000L + 1234567 * 1000L, "with names, places, marks and dates");
        // reading from anywhere
        byte[] big = all.get(ids.get(6)); Random q = new Random(5); try (SafeCore.Reader x = w.read(ids.get(6))) { for (int i = 0; i < 300; i++) { int at = q.nextInt(big.length), l = 1 + q.nextInt(90000); byte[] b = new byte[l]; int m = x.read(at, b, 0, l); ok(m > 0 && Arrays.equals(Arrays.copyOf(b, m), Arrays.copyOfRange(big, at, at + m)), "read at " + at); } ok(x.read(big.length, new byte[4], 0, 4) == -1, "ends at the end"); }
        try (InputStream in = w.read(ids.get(6)).stream()) { ok(in.skip(700000) == 700000 && Arrays.equals(in.readAllBytes(), Arrays.copyOfRange(big, 700000, big.length)), "a player can jump"); } ok(Arrays.equals(w.all(ids.get(3), 1 << 20), all.get(ids.get(3))), "whole file in memory"); ok(fails(() -> w.all(ids.get(6), 1000)) != null, "too big for memory is refused");
        // back out
        for (int i = 0; i < ids.size(); i++) { File o = w.take(ids.get(i), core, FileCore.QUIET); ok(Arrays.equals(Files.readAllBytes(o.toPath()), all.get(ids.get(i))) && o.getPath().endsWith("DCIM/Trip ü/f" + sizes[i] + ".bin") && Math.abs(o.lastModified() - (1700000000000L + sizes[i] * 1000L)) < 1000, "comes back identical, " + sizes[i]); }
        ok(sealed(r).length == 1, "locked copies are gone after moving out"); put(r, "Documents/diary secret name.txt", "other".getBytes()); File o = w.take(tid, core, FileCore.QUIET); ok(o.getName().equals("diary secret name (1).txt") && Arrays.equals(Files.readAllBytes(o.toPath()), secret), "never overwrites when moving out");
        // damage is noticed and nothing is deleted
        File f1 = put(r, "a/one.bin", rnd(200000, 1)); String i1 = w.put(f1, "a/one.bin", "", FileCore.QUIET).id; File s1 = new File(d, i1 + ".safe"); byte[] whole = Files.readAllBytes(s1.toPath()), bent = whole.clone(); bent[whole.length - 70000] ^= 1; Files.write(s1.toPath(), bent); ok(fails(() -> w.take(i1, core, FileCore.QUIET)).contains("damaged") && s1.exists() && !f1.exists() && new File(r, "a").list().length == 0, "a damaged file is refused, kept, and leaves nothing half-written");
        Files.write(s1.toPath(), Arrays.copyOf(whole, whole.length - 5)); SafeCore w2 = new SafeCore(r, 8); w2.open("123456"); ok(w2.list().isEmpty() && w2.unreadable() == 1 && s1.exists(), "a cut-off file is counted, not deleted"); Files.write(s1.toPath(), whole); ok(w2.list().size() == 1, "and fine again once repaired");
        // pieces can't be swapped
        byte[] sw = whole.clone(); int hd = whole.length - 200000 - 4 * 16, pc = 65552; System.arraycopy(whole, hd, sw, hd + pc, pc); System.arraycopy(whole, hd + pc, sw, hd, pc); Files.write(s1.toPath(), sw); SafeCore w3 = new SafeCore(r, 8); w3.open("123456"); ok(fails(() -> w3.all(i1, 1 << 20)) != null, "swapped pieces are noticed"); Files.write(s1.toPath(), whole);
        // interrupted work
        Files.write(new File(d, "00.part").toPath(), secret); SafeCore w4 = new SafeCore(r, 8); w4.open("123456"); ok(!new File(d, "00.part").exists() && s1.exists(), "leftovers of an interruption are cleared");
        // key file: damaged, missing, changed
        File k = new File(d, "key"), kc = new File(d, "key.copy"); Files.write(k.toPath(), "rubbish".getBytes()); SafeCore w5 = new SafeCore(r, 8); w5.open("123456"); ok(w5.list().size() == 1 && Files.readAllLines(k.toPath()).equals(Files.readAllLines(kc.toPath())), "a damaged key file is repaired from its copy"); kc.delete(); new SafeCore(r, 8).open("123456"); ok(kc.exists(), "a missing copy is made again");
        ok(fails(() -> w5.change("999999", "222222")).startsWith("WrongPin"), "changing needs the old PIN"); w5.change("123456", "222222"); ok(w5.isOpen() && w5.list().size() == 1, "PIN changed"); SafeCore w6 = new SafeCore(r, 8); ok(fails(() -> w6.open("123456")).startsWith("WrongPin"), "the old PIN no longer works"); w6.open("222222"); byte[] mk = w6.key(); SafeCore w7 = new SafeCore(r, 8); ok(fails(() -> w7.openWith(new byte[32])) != null && !w7.isOpen(), "a wrong key is refused"); w7.openWith(mk); ok(w7.list().size() == 1, "opens with the kept key (fingerprint)");
        // the original stays when locking fails
        File gone = new File(r, "a/none.bin"); ok(fails(() -> w7.put(gone, "a/none.bin", "", FileCore.QUIET)).contains("no longer"), "a missing file is refused"); File ch = put(r, "a/live.bin", rnd(300000, 3)); boolean[] once = { false }; String e = fails(() -> w7.put(ch, "a/live.bin", "", (x, y) -> { if (!once[0]) { once[0] = true; try (FileOutputStream z = new FileOutputStream(ch, true)) { z.write(7); } catch (IOException q2) { } } })); ok(e != null && e.contains("changed") && ch.length() == 300001 && w7.list().size() == 1, "a file that changes meanwhile is not locked, and kept");
        // the rest of the app does not see it
        StringWriter sc = new StringWriter(); core.scan(sc); ok(!sc.toString().contains("somewhere-safe") && !sc.toString().contains(".safe"), "the safe folder is not in the file list"); w7.erase(i1); ok(sealed(r).length == 0, "erased"); ok(fails(() -> w7.erase("../../x")) != null, "strange ids are refused");
        // lending, new PIN while open, wipe
        File ln = put(r, "a/lend.bin", secret); SafeCore w8 = new SafeCore(r, 8); w8.open("222222"); SafeCore.Item li = w8.put(ln, "a/lend.bin", "", FileCore.QUIET); SafeCore.Lent le = w8.lend(li.id); w8.lock(); ok(Arrays.equals(le.all(99), secret) && fails(() -> w8.lend(li.id)) != null, "a lent file can still be read after locking, others can't be lent"); ok(fails(() -> w8.renew("333333")) != null, "no new PIN while locked"); w8.open("222222"); w8.renew("333333"); w8.lock(); ok(fails(() -> w8.open("222222")).startsWith("WrongPin"), "renewed"); w8.open("333333"); ok(Arrays.equals(w8.all(li.id, 99), secret), "files stay readable with the new PIN"); w8.wipe(); ok(!w8.exists() && !d.exists() && !w8.isOpen(), "wiped"); w8.create("444444"); ok(w8.list().isEmpty(), "and can start again");
        ByteArrayOutputStream zo = new ByteArrayOutputStream(); try (java.util.zip.ZipOutputStream z = new java.util.zip.ZipOutputStream(zo)) { z.putNextEntry(new java.util.zip.ZipEntry("in/side.txt")); z.write(5); } ok(FileCore.zipList(new ByteArrayInputStream(zo.toByteArray()), 9).get(0)[0].equals("in/side.txt"), "zip in the safe can be listed");
        long t0 = System.nanoTime(); s.invoke(null, "123456".getBytes(), new byte[16], 1 << 15, 8, 3, 32); System.out.println(n + " safe folder checks passed; one PIN try takes " + (System.nanoTime() - t0) / 1000000 + " ms here");
    }
    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }
}
