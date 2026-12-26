package io.github.isaalisaz.daftar;

import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import java.util.*;

/** قارئ ثاني للباركود المايل: بيلف الصورة على زوايا مختلفة وبيجرّب. بينادى من خيط واحد. */
class Tilted {
    static final double[] ANGLES = {0, 9, -9, 18, -18, 27, -27, 36, -36, 45, -45};
    private final MultiFormatReader reader = new MultiFormatReader();
    private byte[] out = new byte[0];

    Tilted() {
        Map<DecodeHintType, Object> h = new EnumMap<>(DecodeHintType.class);
        h.put(DecodeHintType.TRY_HARDER, true); // بيقرأ كمان المقلوب والعمودي
        h.put(DecodeHintType.POSSIBLE_FORMATS, EnumSet.of(BarcodeFormat.EAN_13, BarcodeFormat.UPC_A, BarcodeFormat.EAN_8, BarcodeFormat.CODE_128));
        reader.setHints(h);
    }

    /** y: إضاءة الصورة مثل ما طلعت من الكاميرا، وturn: كم درجة لازم تلف لتصير واقفة. */
    String read(byte[] y, int stride, int w, int h, int turn, double angle) {
        boolean side = turn % 180 != 0; int uw = side ? h : w, uh = side ? w : h;
        int ow = Math.min(uw, 1280), oh = Math.min(uh, 960);
        if (out.length < ow * oh) out = new byte[ow * oh];
        double a = Math.toRadians(angle), c = Math.cos(a), s = Math.sin(a), k = (double) uw / ow;
        for (int j = 0, o = 0; j < oh; j++) for (int i = 0; i < ow; i++, o++) {
            double dx = (i - ow / 2.0) * k, dy = (j - oh / 2.0) * k, ux = uw / 2.0 + dx * c - dy * s, uy = uh / 2.0 + dx * s + dy * c, bx, by;
            switch (turn) { case 90: bx = uy; by = h - 1 - ux; break; case 180: bx = w - 1 - ux; by = h - 1 - uy; break; case 270: bx = w - 1 - uy; by = ux; break; default: bx = ux; by = uy; }
            int x0 = (int) bx, y0 = (int) by;
            if (bx < 0 || by < 0 || x0 >= w - 1 || y0 >= h - 1) { out[o] = (byte) 128; continue; }
            double fx = bx - x0, fy = by - y0; int p = y0 * stride + x0;
            out[o] = (byte) (((y[p] & 255) * (1 - fx) + (y[p + 1] & 255) * fx) * (1 - fy) + ((y[p + stride] & 255) * (1 - fx) + (y[p + stride + 1] & 255) * fx) * fy);
        }
        try { return reader.decodeWithState(new BinaryBitmap(new HybridBinarizer(new PlanarYUVLuminanceSource(out, ow, oh, 0, 0, ow, oh, false)))).getText(); }
        catch (ReaderException | RuntimeException e) { return null; }
    }
}
