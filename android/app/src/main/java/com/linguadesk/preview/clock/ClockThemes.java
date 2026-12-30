package com.linguadesk.preview.clock;

/** The original dial artwork uses a different order from the app's theme chooser. */
final class ClockThemes {
    static final String[] KEYS={"frutiger","fluent","aero","ancient-forest","christmas-eve",
            "golden-autumn","lunar-surface","starry-universe","volcanic-lava","holy-light-temple"};
    static final String[] NAMES={"绿洲晨露","极光浮梦","晴空海岸","森林秘境","雪夜星愿",
            "秋日暖阳","月面静默","星海巡游","余烬之歌","圣光神殿"};
    static final String[] MODES={"日间","夜间"};
    static int index(String key) {
        for(int i=0;i<KEYS.length;i++)if(KEYS[i].equals(key))return i;
        return 0;
    }
}
