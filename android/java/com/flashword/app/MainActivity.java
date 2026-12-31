package com.flashword.app;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final int BASE_PORT = 18443;

    private WebView web;
    private ServerSocket server;
    private volatile boolean running = true;
    private int port = BASE_PORT;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#1C1C1E"));
        getWindow().setNavigationBarColor(Color.parseColor("#1C1C1E"));
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            View decor = getWindow().getDecorView();
            int flags = decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(flags & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }
        startServer();

        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " FlashWordApp/1.5.1");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        }
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !url.startsWith("http://127.0.0.1:");
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.loadUrl("http://127.0.0.1:" + port + "/index.html");
    }

    private void startServer() {
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                for (int i = 0; i < 10; i++) {
                    try {
                        ServerSocket ss = new ServerSocket();
                        ss.setReuseAddress(true);
                        ss.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), BASE_PORT + i));
                        server = ss;
                        port = BASE_PORT + i;
                        break;
                    } catch (IOException ignored) {
                    }
                }
                if (server == null) return;
                while (running) {
                    try {
                        final Socket sock = server.accept();
                        Thread worker = new Thread(new Runnable() {
                            @Override
                            public void run() {
                                handle(sock);
                            }
                        }, "flashword-http-worker");
                        worker.setDaemon(true);
                        worker.start();
                    } catch (IOException e) {
                        if (running) break;
                    }
                }
            }
        }, "flashword-local-http");
        t.setDaemon(true);
        t.start();
        for (int i = 0; i < 100 && server == null; i++) {
            try {
                Thread.sleep(20);
            } catch (InterruptedException ignored) {
            }
        }
    }

    private void handle(Socket sock) {
        try {
            sock.setSoTimeout(6000);
            InputStream in = sock.getInputStream();
            ByteArrayOutputStream head = new ByteArrayOutputStream();
            int b;
            while ((b = in.read()) != -1) {
                head.write(b);
                if (head.size() > 16384) return;
                if (head.size() >= 4 && head.toString("US-ASCII").endsWith("\r\n\r\n")) break;
            }
            String[] lines = head.toString("US-ASCII").split("\r\n");
            if (lines.length == 0) return;
            String[] req = lines[0].split(" ");
            if (req.length < 2) return;
            String raw = req[1].split("\\?")[0];
            String path = URLDecoder.decode(raw, "UTF-8");
            if (path.equals("/") || path.isEmpty()) path = "/index.html";
            String rel = path.startsWith("/") ? path.substring(1) : path;
            if (rel.contains("..")) {
                send404(sock);
                return;
            }
            byte[] data = readAsset("public/" + rel);
            if (data == null) data = readAsset("public/index.html");
            if (data == null) {
                send404(sock);
                return;
            }
            OutputStream out = sock.getOutputStream();
            String hdr = "HTTP/1.1 200 OK\r\n"
                    + "Content-Type: " + mimeOf(rel) + "\r\n"
                    + "Content-Length: " + data.length + "\r\n"
                    + "Cache-Control: no-cache\r\n"
                    + "X-Content-Type-Options: nosniff\r\n"
                    + "Connection: close\r\n\r\n";
            out.write(hdr.getBytes("US-ASCII"));
            out.write(data);
            out.flush();
        } catch (Exception ignored) {
        } finally {
            try {
                sock.close();
            } catch (IOException ignored) {
            }
        }
    }

    private byte[] readAsset(String path) {
        try {
            InputStream in = getAssets().open(path);
            try {
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                return bos.toByteArray();
            } finally {
                in.close();
            }
        } catch (IOException e) {
            return null;
        }
    }

    private static void send404(Socket sock) throws IOException {
        byte[] body = "Not Found".getBytes("US-ASCII");
        OutputStream out = sock.getOutputStream();
        out.write(("HTTP/1.1 404 Not Found\r\nContent-Length: " + body.length
                + "\r\nConnection: close\r\n\r\n").getBytes("US-ASCII"));
        out.write(body);
        out.flush();
    }

    private static String mimeOf(String path) {
        String p = path.toLowerCase(Locale.US);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html; charset=utf-8";
        if (p.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json; charset=utf-8";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onDestroy() {
        running = false;
        if (server != null) {
            try {
                server.close();
            } catch (IOException ignored) {
            }
        }
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
