package com.linguadesk.preview.clock;
import java.time.LocalTime;
import java.util.EnumSet;

public class ClockWidgetTest {
    static void require(boolean ok) { if (!ok) throw new AssertionError(); }
    public static void main(String[] args) {
        require(RomanianTime.format(LocalTime.of(4,43),true).equals("Este ora cinci fără șaptesprezece."));
        require(RomanianTime.format(LocalTime.of(4,36),true).equals("Este ora cinci fără douăzeci și patru."));
        require(WidgetFit.layout(380,318) == WidgetFit.Layout.LARGE);
        require(WidgetFit.layout(154,318) == WidgetFit.Layout.TALL);
        require(WidgetFit.layout(546,159) == WidgetFit.Layout.WIDE);
        require(WidgetFit.layout(148,156) == WidgetFit.Layout.MINI);
        EnumSet<WidgetFit.Scene> seen = EnumSet.noneOf(WidgetFit.Scene.class);
        int count=0;
        for(int w=148;w<=850;w++) for(int h=156;h<=750;h++) {
            count++;
            seen.add(WidgetFit.scene(w,h));
            switch (WidgetFit.layout(w,h)) {
                case LARGE: require(h-14-46-37-4-38>=119 && w>=244);break;
                case TALL: require(h-14-42-43-4-36>=89);break;
                case MINI: require(h-12-30-41-2-32>=39);break;
                case WIDE: require(h-14-36-4>=42+55 && w>=244);break;
            }
        }
        require(seen.size()==5);
        System.out.println("PASS: "+count+" size decisions, four layout samples, five scene buckets, two time checks");
    }
}
