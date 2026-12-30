package com.linguadesk.preview.clock;

/** Host bounds are dp. Choose the layout independently from the photo crop. */
final class WidgetFit {
    enum Layout { MINI, WIDE, TALL, LARGE }
    enum Scene { DEEP, TOWER, LAKE, WIDE, PANORAMA }
    static Layout layout(int w, int h) {
        if (w >= 244 && (h < 258 || w >= 1.57 * h)) return Layout.WIDE;
        if (h < 228) return Layout.MINI;
        if (w < 244 || h < 258) return Layout.TALL;
        return Layout.LARGE;
    }
    static Scene scene(int w, int h) {
        double ratio = (double)w / h;
        if (ratio < .50) return Scene.DEEP;
        if (ratio < .83) return Scene.TOWER;
        if (ratio < 1.5) return Scene.LAKE;
        if (ratio < 2.5) return Scene.WIDE;
        return Scene.PANORAMA;
    }
}
