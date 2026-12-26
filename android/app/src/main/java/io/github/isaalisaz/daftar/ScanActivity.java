package io.github.isaalisaz.daftar;

import android.Manifest;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.Log;
import android.util.Size;
import android.view.*;
import android.widget.*;
import androidx.activity.ComponentActivity;
import androidx.annotation.OptIn;
import androidx.camera.core.*;
import androidx.camera.core.Camera;
import androidx.camera.core.resolutionselector.*;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.barcode.*;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;
import java.util.List;
import java.util.concurrent.*;

/** مسح الباركود: بيقرأ من أي مكان بالصورة، مايل أو مقلوب، مع تقريب لحاله وفلاش. كلو على الجهاز وبدون نت. */
public class ScanActivity extends ComponentActivity {
    static final String CODE = "code", TAG = "DaftarScan";
    private static final int[] FORMATS = {Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E, Barcode.FORMAT_CODE_128, Barcode.FORMAT_CODE_39, Barcode.FORMAT_CODE_93, Barcode.FORMAT_ITF, Barcode.FORMAT_CODABAR, Barcode.FORMAT_QR_CODE, Barcode.FORMAT_DATA_MATRIX};
    // نفس الغرض ما بينحسب مرتين لحاله: لازم يغيب عن الكاميرا شوي
    private static String last = "";
    private static long lastSeen;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private PreviewView preview;
    private TextView hint, light;
    private Camera camera;
    private BarcodeScanner scanner;
    private boolean done, torch, asked;
    private String maybe = "";
    private int frames, turn;
    private String tiltMaybe = "";
    private final Tilted tilted = new Tilted();
    private byte[] luma = new byte[0];
    private final Executor safe = r -> { try { worker.execute(r); } catch (RejectedExecutionException ignored) { } };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        build();
        String test = getIntent().getStringExtra("test");
        if (test != null && (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) { selfTest(test); return; }
        if (granted()) start(); else { asked = true; requestPermissions(new String[]{Manifest.permission.CAMERA}, 1); }
    }

    private boolean granted() { return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED; }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        super.onRequestPermissionsResult(code, p, r);
        if (granted()) start(); else denied();
    }
    @Override protected void onResume() { super.onResume(); if (asked && camera == null && !done && granted() && scanner == null) start(); }

    private void denied() {
        hint.setText("الكاميرا مسكّرة عن دفتر. اضغط هون وافتح إذنها من الإعدادات");
        hint.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))));
    }

    private BarcodeScanner scanner(boolean zoom) {
        BarcodeScannerOptions.Builder o = new BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_EAN_13, FORMATS);
        if (zoom) {
            ZoomState z = camera.getCameraInfo().getZoomState().getValue();
            o.setZoomSuggestionOptions(new ZoomSuggestionOptions.Builder(ratio -> {
                if (done || camera == null) return false;
                camera.getCameraControl().setZoomRatio(ratio); return true;
            }).setMaxSupportedZoomRatio(Math.min(4f, z == null ? 1f : z.getMaxZoomRatio())).build());
        }
        return BarcodeScanning.getClient(o.build());
    }

    private void start() {
        hint.setText("وجّه الكاميرا على الباركود"); hint.setOnClickListener(null);
        ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(this);
        f.addListener(() -> {
            if (done || isFinishing()) return;
            try {
                ProcessCameraProvider p = f.get();
                Preview v = new Preview.Builder().build();
                v.setSurfaceProvider(preview.getSurfaceProvider());
                ImageAnalysis a = new ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .setResolutionSelector(new ResolutionSelector.Builder().setResolutionStrategy(new ResolutionStrategy(new Size(1920, 1080), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)).build()).build();
                p.unbindAll();
                camera = p.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, v, a);
                scanner = scanner(true);
                a.setAnalyzer(worker, this::analyze);
                light.setVisibility(camera.getCameraInfo().hasFlashUnit() ? View.VISIBLE : View.GONE);
                ui.postDelayed(() -> { if (!done) hint.setText("ما عم يقرأ؟ قرّب شوي، أو شغّل الفلاش، أو المس الباركود ليوضح"); }, 6000);
            } catch (Exception e) { Log.e(TAG, "camera", e); hint.setText("الكاميرا مو متاحة. اكتب الرقم بإيدك"); }
        }, getMainExecutor());
    }

    @OptIn(markerClass = ExperimentalGetImage.class)
    private void analyze(ImageProxy im) {
        if (done || im.getImage() == null) { im.close(); return; }
        int r = im.getImageInfo().getRotationDegrees();
        boolean side = r % 180 != 0;
        int w = side ? im.getHeight() : im.getWidth(), h = side ? im.getWidth() : im.getHeight();
        if (frames++ == 0) Log.i(TAG, "frames " + w + "x" + h);
        scanner.process(InputImage.fromMediaImage(im.getImage(), r)).addOnCompleteListener(safe, t -> {
            try {
                Barcode b = !done && t.isSuccessful() ? pick(t.getResult(), w, h) : null;
                if (b != null) { ui.post(() -> take(b)); return; }
                if (!done) tilt(im, r);
            } catch (RuntimeException e) { Log.w(TAG, "read", e); } finally { im.close(); }
        });
    }
    /** كل صورة منجرّب زاوية. إذا قرأ شي، منثبت عليها لصورة ثانية حتى نتأكد من الرقم. */
    private void tilt(ImageProxy im, int r) {
        ImageProxy.PlaneProxy p = im.getPlanes()[0]; java.nio.ByteBuffer b = p.getBuffer(); b.rewind();
        if (luma.length < b.remaining()) luma = new byte[b.remaining()];
        b.get(luma, 0, b.remaining());
        String c = tilted.read(luma, p.getRowStride(), im.getWidth(), im.getHeight(), r, Tilted.ANGLES[turn]);
        if (c == null || c.trim().isEmpty()) { turn = (turn + 1) % Tilted.ANGLES.length; return; }
        String v = c.trim();
        if (v.equals(tiltMaybe)) { tiltMaybe = ""; ui.post(() -> accept(v)); } else tiltMaybe = v;
    }

    /** إذا في أكتر من باركود بالصورة، منختار الأقرب للنص. */
    static Barcode pick(List<Barcode> l, int w, int h) {
        Barcode best = null; double bd = 9e9;
        for (Barcode b : l) {
            if (b.getRawValue() == null || b.getRawValue().trim().isEmpty()) continue;
            Rect r = b.getBoundingBox();
            double d = r == null ? 1e6 : Math.hypot(r.exactCenterX() - w / 2f, r.exactCenterY() - h / 2f);
            if (d < bd) { bd = d; best = b; }
        }
        return best;
    }

    private void take(Barcode b) {
        if (done || b == null) return;
        String c = b.getRawValue().trim(); int f = b.getFormat();
        // أرقام المنتجات فيها خانة تحقق. غيرها بدو قراءتين متل بعض
        boolean sure = f == Barcode.FORMAT_EAN_13 || f == Barcode.FORMAT_EAN_8 || f == Barcode.FORMAT_UPC_A || f == Barcode.FORMAT_QR_CODE || f == Barcode.FORMAT_DATA_MATRIX || f == Barcode.FORMAT_CODE_128;
        if (!sure && !c.equals(maybe)) { maybe = c; return; }
        accept(c);
    }
    private void accept(String c) {
        if (done) return;
        long now = SystemClock.elapsedRealtime();
        if (c.equals(last) && now - lastSeen < 2500) { lastSeen = now; hint.setText("انقرأ هالغرض. قرّب الغرض يلي بعده"); return; }
        last = c; lastSeen = now;
        try { ToneGenerator t = new ToneGenerator(AudioManager.STREAM_MUSIC, 80); t.startTone(ToneGenerator.TONE_PROP_BEEP, 120); ui.postDelayed(t::release, 250); } catch (RuntimeException ignored) { }
        preview.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        finishWith(c);
    }
    private void finishWith(String c) { if (done) return; done = true; Log.i(TAG, "code " + c); setResult(RESULT_OK, new Intent().putExtra(CODE, c)); finish(); }

    @Override protected void onDestroy() { super.onDestroy(); done = true; ui.removeCallbacksAndMessages(null); worker.shutdown(); if (scanner != null) scanner.close(); }

    /** للفحص الآلي فقط: يقرأ صورة بدل الكاميرا. ما بيشتغل بنسخة الزباين. */
    private void selfTest(String path) {
        done = false; Bitmap m = BitmapFactory.decodeFile(path);
        if (m == null) { Log.i(TAG, "test file missing"); finish(); return; }
        BarcodeScanner s = scanner(false);
        s.process(InputImage.fromBitmap(m, 0)).addOnCompleteListener(safe, t -> {
            Barcode b = t.isSuccessful() ? pick(t.getResult(), m.getWidth(), m.getHeight()) : null;
            int w = m.getWidth(), h = m.getHeight(); int[] px = new int[w * h]; m.getPixels(px, 0, w, 0, 0, w, h); byte[] y = new byte[w * h];
            for (int i = 0; i < px.length; i++) y[i] = (byte) ((Color.red(px[i]) * 77 + Color.green(px[i]) * 150 + Color.blue(px[i]) * 29) >> 8);
            String z = null; for (double a : Tilted.ANGLES) if ((z = tilted.read(y, w, w, h, 0, a)) != null) break;
            Log.i(TAG, "test " + new java.io.File(path).getName() + " " + (b == null ? "none" : b.getRawValue()) + " " + (z == null ? "none" : z)); s.close(); done = true; finish();
        });
    }

    // ---- الشكل ----
    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private TextView button(String t, int bg, int fg) {
        TextView b = new TextView(this); b.setText(t); b.setTextColor(fg); b.setTextSize(16); b.setGravity(Gravity.CENTER); b.setPadding(dp(18), 0, dp(18), 0); b.setMinHeight(dp(52));
        GradientDrawable g = new GradientDrawable(); g.setColor(bg); g.setCornerRadius(dp(10)); b.setBackground(g); return b;
    }
    private void build() {
        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(Color.BLACK); root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        preview = new PreviewView(this); preview.setScaleType(PreviewView.ScaleType.FILL_CENTER); root.addView(preview, new FrameLayout.LayoutParams(-1, -1));
        root.addView(new Frame(this), new FrameLayout.LayoutParams(-1, -1));
        preview.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_UP && camera != null) { camera.getCameraControl().startFocusAndMetering(new FocusMeteringAction.Builder(preview.getMeteringPointFactory().createPoint(e.getX(), e.getY())).setAutoCancelDuration(4, TimeUnit.SECONDS).build()); v.performClick(); }
            return true;
        });
        LinearLayout bar = new LinearLayout(this); bar.setOrientation(LinearLayout.VERTICAL); bar.setPadding(dp(16), dp(12), dp(16), dp(20));
        hint = new TextView(this); hint.setTextColor(Color.WHITE); hint.setTextSize(17); hint.setGravity(Gravity.CENTER); hint.setPadding(dp(8), dp(8), dp(8), dp(14)); hint.setShadowLayer(6, 0, 0, Color.BLACK); hint.setText("وجّه الكاميرا على الباركود");
        LinearLayout row = new LinearLayout(this);
        light = button("فلاش", 0xE6F2D675, 0xFF14281F); light.setVisibility(View.GONE);
        light.setOnClickListener(v -> { if (camera == null) return; torch = !torch; camera.getCameraControl().enableTorch(torch); light.setText(torch ? "طفّي الفلاش" : "فلاش"); });
        TextView hand = button("اكتب الرقم", 0xE6173F32, Color.WHITE), shut = button("رجوع", 0x99000000, Color.WHITE);
        View.OnClickListener quit = v -> { done = true; setResult(RESULT_CANCELED); finish(); };
        hand.setOnClickListener(quit); shut.setOnClickListener(quit);
        for (TextView b : new TextView[]{light, hand, shut}) { LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(0, dp(52), 1); l.setMargins(dp(4), 0, dp(4), 0); row.addView(b, l); }
        bar.addView(hint); bar.addView(row);
        root.addView(bar, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        root.setOnApplyWindowInsetsListener((v, i) -> { bar.setPadding(dp(16), dp(12), dp(16), dp(20) + i.getSystemWindowInsetBottom()); return i; });
        setContentView(root);
    }

    /** إطار عريض بشكل الباركود، للتوجيه بس. القراءة من كل الصورة. */
    private static class Frame extends View {
        private final Paint shade = new Paint(), line = new Paint(Paint.ANTI_ALIAS_FLAG); private final Path path = new Path(); private final float d;
        Frame(android.content.Context c) { super(c); d = c.getResources().getDisplayMetrics().density; shade.setColor(0x66000000); line.setColor(0xFFF2D675); line.setStyle(Paint.Style.STROKE); line.setStrokeWidth(3 * d); setWillNotDraw(false); }
        @Override protected void onDraw(Canvas c) {
            float w = Math.min(getWidth() * .86f, 420 * d), h = w * .56f, x = (getWidth() - w) / 2, y = getHeight() * .42f - h / 2, r = 14 * d;
            path.reset(); path.setFillType(Path.FillType.EVEN_ODD); path.addRect(0, 0, getWidth(), getHeight(), Path.Direction.CW); path.addRoundRect(x, y, x + w, y + h, r, r, Path.Direction.CW);
            c.drawPath(path, shade); c.drawRoundRect(x, y, x + w, y + h, r, r, line);
        }
    }
}
