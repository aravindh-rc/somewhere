package com.zukonium.somewhere;

import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/** A stand-in for the phone: the real FileCore behind a tiny web server, so the screens can be tested in a browser. */
public class FakePhone {
    static String j(String s) { StringBuilder b = new StringBuilder(); FileCore.quote(b, s); return b.toString(); }
    static String d(String s) { return new String(Base64.getDecoder().decode(s), StandardCharsets.UTF_8); }
    interface Each { String go(String[] a) throws Exception; }
    public static void main(String[] a) throws Exception {
        File root = new File(a[0]), web = new File(a[1]), priv = new File(a[2]); priv.mkdirs(); FileCore c = new FileCore(root); SafeCore v = new SafeCore(root, 8); WordsCore wc = new WordsCore(new File(priv, "words")); final byte[][] kept = new byte[1][]; HttpServer s = HttpServer.create(new InetSocketAddress(Integer.parseInt(a[3])), 0); s.setExecutor(java.util.concurrent.Executors.newFixedThreadPool(8));
        final List<FileCore.Entry>[] last = new List[] { new ArrayList<>() };
        s.createContext("/", x -> {
            String p = x.getRequestURI().getPath(), q = x.getRequestURI().getRawQuery(); byte[] out; int code = 200; String type = "application/json";
            try {
                if (p.startsWith("/api/")) {
                    List<String[]> rows = new ArrayList<>(); String body = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8); for (String l : body.split("\n")) if (!l.isEmpty()) { String[] r = l.split("\t", -1); for (int i = 0; i < r.length; i++) r[i] = d(r[i]); rows.add(r); }
                    String[] f = rows.isEmpty() ? new String[0] : rows.get(0); String r;
                    synchronized (c) { switch (p.substring(5)) {
                        case "scan": try (Writer w = new OutputStreamWriter(new FileOutputStream(new File(priv, "scan")), "UTF-8")) { last[0] = c.scan(w); } r = "{\"bins\":" + c.bins() + "}"; break;
                        case "move": r = each(rows, i -> told(c, c.move(c.at(i[0]), c.at(i[1]), i[2]))); break;
                        case "copy": r = each(rows, i -> told(c, c.copy(c.at(i[0]), c.at(i[1]), i[2], FileCore.QUIET))); break;
                        case "bin": r = each(rows, i -> "\"id\":" + j(c.bin(c.at(i[0])))); break;
                        case "restore": r = each(rows, i -> told(c, c.restore(i[3], c.at(i[1]), i[2]))); break;
                        case "erase": r = each(rows, i -> { if (i[3].startsWith("safe:")) v.erase(i[3].substring(5)); else if (!i[3].isEmpty()) c.eraseBinned(i[3]); else c.erase(c.at(i[0])); return "\"x\":1"; }); break;
                        case "makeDir": c.makeDir(f[0]); r = "{}"; break;
                        case "renameDir": c.renameDir(f[0], f[1]); r = "{}"; break;
                        case "removeDir": r = "{\"gone\":" + c.removeEmpty(c.at(f[0])) + "}"; break;
                        case "zip": { List<File> l = new ArrayList<>(); List<String> n = new ArrayList<>(); for (String[] i : rows.subList(1, rows.size())) { l.add(c.at(i[0])); n.add(i[4]); } r = "{" + told(c, c.zip(l, n, c.at(f[0]), f[1], FileCore.QUIET)) + "}"; break; }
                        case "unzip": r = "{\"path\":" + j(c.rel(c.unzip(c.at(f[0]), c.at(f[0]).getParentFile(), FileCore.QUIET))) + "}"; break;
                        case "write": { File t = new File(priv, "new-" + f[0]); try (FileOutputStream o = new FileOutputStream(t, !f[2].equals("true"))) { o.write(Base64.getDecoder().decode(f[1])); } r = f[3].equals("true") ? "{" + told(c, c.copy(t, c.at(f[4]), f[5], FileCore.QUIET)) + "}" : "{}"; break; }
                        case "recall": r = new File(priv, "scan").length() > 0 ? "{\"count\":1,\"bins\":" + c.bins() + "}" : "{\"count\":-1,\"bins\":[]}"; break;
                        case "zipList": { StringBuilder b = new StringBuilder(); for (String[] e : FileCore.zipList(c.at(f[0]), 5000)) b.append(b.length() > 0 ? "," : "").append("[" + j(e[0]) + "," + e[1] + "]"); r = "{\"items\":[" + b + "]}"; break; }
                        case "loadNotes": { File n = new File(priv, "notes"); r = "{\"text\":" + j(n.exists() ? new String(Files.readAllBytes(n.toPath()), StandardCharsets.UTF_8) : "") + "}"; break; }
                        case "saveNotes": Files.write(new File(priv, "notes").toPath(), f[0].getBytes(StandardCharsets.UTF_8)); r = "{}"; break;
                        case "study": { Map<String, String> m = c.duplicates(last[0], new HashMap<>(), FileCore.QUIET); StringBuilder b = new StringBuilder(); for (FileCore.Entry e : last[0]) if (m.containsKey(e.path)) b.append(e.path + "\t" + e.size + "\t" + e.time + "\t" + m.get(e.path) + "\t-\t0\n"); Files.write(new File(priv, "looks").toPath(), b.toString().getBytes(StandardCharsets.UTF_8)); r = "{}"; break; }
                        case "wordsState": r = "{\"done\":0,\"total\":0}"; break;
                        case "words": { List<FileCore.Entry> l = wc.todo(last[0]); for (FileCore.Entry e : l) wc.add(e.path, e.size, e.time, seen(e.path, () -> new FileInputStream(c.at(e.path)))); r = "{\"done\":" + l.size() + ",\"total\":" + l.size() + ",\"end\":true}"; break; }
                        case "wordsFind": { StringBuilder b = new StringBuilder(); for (WordsCore.Hit h : wc.search(f[0], 2000)) b.append(b.length() > 0 ? "," : "").append("[" + j(h.path) + "," + h.page + "," + j(h.text) + "]"); r = "{\"items\":[" + b + "]}"; break; }
                        case "wordsRead": r = "{\"text\":" + j(f[0].startsWith("safe:") ? seen(v.item(f[0].substring(5)).name, () -> v.read(f[0].substring(5)).stream()) : seen(f[0], () -> new FileInputStream(c.at(f[0])))) + "}"; break;
                        case "safeState": r = "{\"exists\":" + v.exists() + ",\"open\":" + v.isOpen() + "}"; break;
                        case "safeOpen": if (f[1].equals("true")) v.create(f[0]); else v.open(f[0]); r = "{}"; break;
                        case "safeKeep": kept[0] = v.key(); r = "{}"; break;
                        case "safeFinger": v.openWith(kept[0]); r = "{}"; break;
                        case "safeRenew": v.renew(f[0]); r = "{}"; break;
                        case "safeLock": v.lock(); r = "{}"; break;
                        case "safeWipe": v.wipe(); r = "{}"; break;
                        case "safeList": { StringBuilder b = new StringBuilder(); for (SafeCore.Item i : v.list()) b.append(b.length() > 0 ? "," : "").append("{\"id\":" + j(i.id) + ",\"name\":" + j(i.name) + ",\"path\":" + j(i.path) + ",\"note\":" + j(i.note) + ",\"size\":" + i.size + ",\"time\":" + i.time + "}"); r = "{\"items\":[" + b + "],\"unreadable\":" + v.unreadable() + "}"; break; }
                        case "safePut": r = each(rows, i -> "\"id\":" + j(v.put(c.at(i[0]), i[0], i[1], FileCore.QUIET).id)); break;
                        case "safeTake": r = each(rows, i -> told(c, v.take(i[0], c, FileCore.QUIET))); break;
                        default: throw new IOException("Unknown " + p);
                    } }
                    out = r.getBytes(StandardCharsets.UTF_8);
                } else if (p.startsWith("/_sw/") && q.startsWith("p=safe%3A")) { String id = q.split("&")[0].substring(9); String nm = v.item(id).name; boolean pic = !p.endsWith("file"); out = nm.endsWith(".mp4") && pic ? Files.readAllBytes(new File(web, "sample/img/dawn.jpg").toPath()) : v.all(id, 1 << 28); type = pic ? "image/jpeg" : "video/webm"; }
                else if (p.startsWith("/_sw/")) { File f = p.endsWith("scan") ? new File(priv, "scan") : p.endsWith("looks") ? new File(priv, "looks") : c.at(URLDecoder.decode(q.split("&")[0].substring(2), "UTF-8")); if (p.endsWith("page")) f = new File(web, "sample/img/bill.jpg"); if ((p.endsWith("thumb") || p.endsWith("view")) && f.getName().endsWith(".mp4")) f = new File(web, "sample/img/dawn.jpg"); out = f.exists() ? Files.readAllBytes(f.toPath()) : new byte[0]; type = p.contains("thumb") || p.contains("view") || p.contains("page") ? "image/jpeg" : p.contains("file") ? "video/webm" : "application/json"; }
                else { File f = new File(web, p.equals("/") ? "index.html" : p); out = Files.readAllBytes(f.toPath()); type = p.endsWith(".js") ? "text/javascript" : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".jpg") ? "image/jpeg" : p.endsWith(".webm") ? "video/webm" : "text/html"; }
            } catch (Exception e) { code = p.startsWith("/api/") ? 500 : 404; out = String.valueOf(e.getMessage()).getBytes(StandardCharsets.UTF_8); }
            String rg = x.getRequestHeaders().getFirst("Range"); if (rg != null && code == 200 && p.contains("file")) { int from = Integer.parseInt(rg.replaceAll("bytes=(\\d+)-.*", "$1")), all = out.length; out = Arrays.copyOfRange(out, Math.min(from, all), all); x.getResponseHeaders().add("Content-Range", "bytes " + from + "-" + (all - 1) + "/" + all); x.getResponseHeaders().add("Accept-Ranges", "bytes"); code = 206; }
            x.getResponseHeaders().add("Content-Type", type); x.sendResponseHeaders(code, out.length == 0 ? -1 : out.length); if (out.length > 0) x.getResponseBody().write(out); x.close();
        });
        s.start(); System.out.println("ready");
    }
    /** Pictures can't be read here, so their names tell what is in them. */
    static String seen(String path, WordsCore.Open o) throws IOException { String n = path.substring(path.lastIndexOf('/') + 1); return WordsCore.kind(n).matches("picture|pdf") ? n.startsWith("Screenshot_1") ? "TNEB Electricity Bill\nAmount due Rs 1,240" : n.equals("manual.pdf") ? "First page\fSecond page about brakes" : "" : WordsCore.read(n, o); }
    static String told(FileCore c, File f) { return "\"path\":" + j(c.rel(f)) + ",\"size\":" + f.length() + ",\"time\":" + f.lastModified(); }
    static String each(List<String[]> rows, Each e) { StringBuilder b = new StringBuilder("{\"items\":["); for (String[] r : rows) { if (b.length() > 10) b.append(','); try { b.append("{\"ok\":true," + e.go(r) + "}"); } catch (Exception x) { b.append("{\"ok\":false,\"error\":" + j("" + x.getMessage()) + "}"); } } return b + "]}"; }
}
