package io.github.isaalisaz.daftar;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.*;
import android.print.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.*;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.*;
import com.google.zxing.integration.android.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import org.json.JSONObject;

/** يعرض ملفات دفتر الموجودة داخل التطبيق، ويوصلها بالكاميرا والطباعة والمشاركة وحساب Google. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int FILES = 11, AUTH = 12, SAVE = 13;
    private WebView web;
    private ValueCallback<Uri[]> files;
    private String scanId, authId, saveId;
    private byte[] saveData;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder().setDomain(HOST)
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return assets.shouldInterceptRequest(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                if ("https".equals(u.getScheme()) || "tel".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (files != null) files.onReceiveValue(null);
                files = cb;
                boolean image = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image");
                try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*"), FILES); }
                catch (ActivityNotFoundException e) { files = null; return false; }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "DaftarNative");
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private void reply(String id, boolean ok, String v) {
        runOnUiThread(() -> web.evaluateJavascript("window.__daftar&&__daftar(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(v == null ? "" : v) + ")", null));
    }
    private static String clean(String n) { return n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-"); }

    class Bridge {
        @JavascriptInterface public void scan(String id) {
            runOnUiThread(() -> {
                scanId = id;
                new IntentIntegrator(MainActivity.this).setPrompt("وجّه الكاميرا على الباركود").setBeepEnabled(true).setOrientationLocked(true).initiateScan();
            });
        }
        @JavascriptInterface public void copy(String t) { runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("دفتر", t))); }
        @JavascriptInterface public void print(String title) {
            runOnUiThread(() -> ((PrintManager) getSystemService(PRINT_SERVICE)).print(title, web.createPrintDocumentAdapter(title), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build()));
        }
        @JavascriptInterface public void share(String id, String name, String mime, String data, String text) {
            try {
                File dir = new File(getCacheDir(), "share");
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                dir.mkdirs();
                File f = new File(dir, clean(name));
                try (OutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(data, Base64.DEFAULT)); }
                Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri(name, u));
                if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                runOnUiThread(() -> startActivity(Intent.createChooser(i, "إرسال")));
                reply(id, true, "");
            } catch (Exception e) { reply(id, false, "share"); }
        }
        @JavascriptInterface public void save(String id, String name, String mime, String data) {
            byte[] b = Base64.decode(data, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT >= 29) try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, clean(name));
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(b); }
                reply(id, true, "");
            } catch (Exception e) { reply(id, false, "save"); }
            else runOnUiThread(() -> {
                saveId = id; saveData = b;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, clean(name)), SAVE); }
                catch (ActivityNotFoundException e) { reply(id, false, "save"); }
            });
        }
        /** إذن الملفات التي ينشئها دفتر فقط. النتيجة رمز مؤقت من Google، ولا نرى كلمة السر. */
        @JavascriptInterface public void token(String id, boolean ask) {
            AuthorizationRequest q = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/drive.file"))).build();
            Identity.getAuthorizationClient(MainActivity.this).authorize(q).addOnSuccessListener(r -> {
                if (!r.hasResolution()) { reply(id, true, r.getAccessToken()); return; }
                PendingIntent p = r.getPendingIntent();
                if (!ask || p == null) { reply(id, false, "expired"); return; }
                authId = id;
                try { startIntentSenderForResult(p.getIntentSender(), AUTH, null, 0, 0, 0); } catch (IntentSender.SendIntentException e) { reply(id, false, "google"); }
            }).addOnFailureListener(e -> reply(id, false, why(e)));
        }
        @JavascriptInterface public void stale(String t) { new Thread(() -> { try { GoogleAuthUtil.clearToken(MainActivity.this, t); } catch (Exception ignored) { } }).start(); }
        @JavascriptInterface public void revoke(String id, String t) {
            new Thread(() -> {
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL("https://oauth2.googleapis.com/revoke").openConnection();
                    c.setConnectTimeout(8000); c.setReadTimeout(8000); c.setDoOutput(true);
                    c.getOutputStream().write(("token=" + URLEncoder.encode(t, "UTF-8")).getBytes(StandardCharsets.UTF_8));
                    c.getResponseCode();
                    GoogleAuthUtil.clearToken(MainActivity.this, t);
                } catch (Exception ignored) { }
                reply(id, true, "");
            }).start();
        }
    }

    private static String why(Exception e) {
        if (!(e instanceof ApiException)) return "google";
        int c = ((ApiException) e).getStatusCode();
        String m = String.valueOf(e.getMessage());
        if (c == CommonStatusCodes.DEVELOPER_ERROR || m.contains("28444")) return "setup";
        if (c == CommonStatusCodes.NETWORK_ERROR) return "offline";
        if (c == CommonStatusCodes.CANCELED) return "closed";
        return "google " + c;
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code == IntentIntegrator.REQUEST_CODE) {
            IntentResult r = IntentIntegrator.parseActivityResult(code, result, data);
            if (scanId != null) reply(scanId, true, r == null ? "" : r.getContents());
            scanId = null;
        } else if (code == FILES) {
            if (files != null) files.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
            files = null;
        } else if (code == AUTH && authId != null) {
            try { reply(authId, true, Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data).getAccessToken()); }
            catch (ApiException e) { reply(authId, false, why(e)); }
            authId = null;
        } else if (code == SAVE && saveId != null) {
            boolean ok = false;
            if (result == RESULT_OK && data != null && data.getData() != null) try (OutputStream o = getContentResolver().openOutputStream(data.getData())) { o.write(saveData); ok = true; } catch (Exception ignored) { }
            reply(saveId, ok, "save"); saveId = null; saveData = null;
        } else super.onActivityResult(code, result, data);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { web.evaluateJavascript("!!(window.appBack&&appBack())", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
}
