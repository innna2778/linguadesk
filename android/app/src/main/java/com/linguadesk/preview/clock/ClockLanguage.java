package com.linguadesk.preview.clock;

import java.time.LocalTime;
import java.util.Locale;

/** Clock expressions, independent of device locale and the installed TTS engine. */
enum ClockLanguage {
    RO("ro-RO","罗马尼亚语","Română"), EN("en-US","英语","English"),
    JA("ja-JP","日语","日本語"), DE("de-DE","德语","Deutsch"),
    FR("fr-FR","法语","Français"), KO("ko-KR","韩语","한국어"),
    HE("he-IL","希伯来语","עברית"), ZH("zh-CN","中文","普通话");
    final String tag, title, nativeName;
    ClockLanguage(String tag, String title, String nativeName) {
        this.tag=tag; this.title=title; this.nativeName=nativeName;
    }
    static ClockLanguage find(String tag) {
        for(ClockLanguage l:values()) if(l.tag.equals(tag)) return l;
        return RO;
    }
    Locale locale() {return Locale.forLanguageTag(tag);}
    static final String[] EN_NUM=("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen").split(" ");
    static final String[] EN_T={"","","twenty","thirty","forty","fifty"};
    static final String[] DE_NUM=("null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn").split(" ");
    static final String[] DE_T={"","","zwanzig","dreißig","vierzig","fünfzig"};
    static final String[] FR_NUM=("zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf").split(" ");
    static final String[] FR_T={"","","vingt","trente","quarante","cinquante"};
    static final String[] HE_NUM={"אפס","אחת","שתיים","שלוש","ארבע","חמש","שש","שבע","שמונה","תשע","עשר","אחת עשרה","שתים עשרה","שלוש עשרה","ארבע עשרה","חמש עשרה","שש עשרה","שבע עשרה","שמונה עשרה","תשע עשרה"};
    static final String[] HE_T={"","","עשרים","שלושים","ארבעים","חמישים"};
    static final String[] KO_H="영 한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 열한 열두".split(" ");
    private String number(int n) {
        int t=n/10,u=n%10;
        switch(this){
            case EN:return n<20?EN_NUM[n]:EN_T[t]+(u==0?"":"-"+EN_NUM[u]);
            case DE:return n<20?DE_NUM[n]:(u==0?"":(u==1?"ein":DE_NUM[u])+"und")+DE_T[t];
            case FR:return n<20?FR_NUM[n]:FR_T[t]+(u==0?"":u==1?" et un":"-"+FR_NUM[u]);
            case HE:return n<20?HE_NUM[n]:HE_T[t]+(u==0?"":" ו"+HE_NUM[u]);
            default:
                String digits=this==KO?"영일이삼사오육칠팔구십":"零一二三四五六七八九十";
                if(n<10)return digits.substring(n,n+1);
                return (t==1?"":digits.substring(t,t+1))+digits.charAt(10)+(u==0?"":digits.substring(u,u+1));
        }
    }
    String format(LocalTime time, boolean full) {
        int hour=time.getHour(), h=RomanianTime.displayHour(hour,full), m=time.getMinute();
        boolean am=hour<12;
        switch(this) {
            case RO:return RomanianTime.format(time,full);
            case EN:
                if(hour==0&&m==0)return "It’s midnight.";
                if(hour==12&&m==0)return "It’s noon.";
                if(full)return "It’s "+(h<10?"zero ":"")+number(h)+(m==0?" hundred hours":(m<10?" zero ":" ")+number(m))+".";
                return "It’s "+number(h)+(m==0?"":(m<10?" oh ":" ")+number(m))+(am?" a.m.":" p.m.");
            case DE:
                String period=full?"":hour<5||hour>=22?" nachts":am?" morgens":hour<14?" mittags":hour<18?" nachmittags":" abends";
                return "Es ist "+(h==1?"ein":number(h))+" Uhr"+(m==0?"":" "+number(m))+period+".";
            case FR:
                String hh=hour==0?"minuit":hour==12?"midi":h==1?"une heure":(h==21?"vingt et une":number(h))+" heures";
                return "Il est "+hh+(m==0?"":" "+number(m))+(full||hour==0||hour==12?"":am?" du matin":hour<18?" de l’après-midi":" du soir")+".";
            case JA:
                return (full?"":am?"午前":"午後")+number(full?h:hour%12)+"時"+(m==0?"":m==30?"半":number(m)+"分")+"です。";
            case KO:
                return (full?"":am?"오전 ":"오후 ")+((h>=1&&h<=12)?KO_H[h]:number(h))+" 시"+(m==0?"":" "+number(m)+" 분")+"입니다.";
            case ZH:
                String part=full?"":hour==0?"凌晨":am?"上午":hour==12?"中午":hour<18?"下午":"晚上";
                return "现在是"+part+(h==2?"两":number(h))+"点"+(m==0?"整":m==30?"半":(m<10?"零":"")+number(m)+"分")+"。";
            case HE:
                String minutes=m==0?"":m==1?" ודקה":m==2?" ושתי דקות":" ו"+number(m)+" דקות";
                String when=full?"":hour<5||hour>=22?" בלילה":am?" בבוקר":hour<14?" בצהריים":hour<18?" אחר הצהריים":" בערב";
                return "השעה "+number(h)+minutes+when+".";
            default:throw new AssertionError();
        }
    }
}
