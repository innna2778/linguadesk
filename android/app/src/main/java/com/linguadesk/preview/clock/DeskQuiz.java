package com.linguadesk.preview.clock;

import java.time.LocalTime;
import java.util.Random;

/** A small persistent reading quiz. No extra alarms, and no collision between 12-hour answers. */
final class DeskQuiz {
    final int minute, winner, choice;
    final long born;
    static final long MAX_AGE=180000L;
    private DeskQuiz(int minute,int winner,int choice,long born) {
        this.minute=minute;this.winner=winner;this.choice=choice;this.born=born;
    }
    static DeskQuiz create(Random random,long now){
        return new DeskQuiz(random.nextInt(288)*5,random.nextInt(3),-1,now);
    }
    DeskQuiz answer(int slot){
        if(choice!=-1 || slot<0 || slot>2)return this;
        return new DeskQuiz(minute,winner,slot,born);
    }
    LocalTime time(){return LocalTime.ofSecondOfDay(60L*minute);}
    String option(int slot,boolean full){
        int pick=(slot-winner+3)%3;
        int offset=pick==0?0:pick==1?5:-60;
        return RomanianTime.display(time().plusMinutes(offset),full);
    }
    String save(){return minute+":"+winner+":"+choice+":"+born;}
    static DeskQuiz read(String raw,long now){
        if(raw==null)return null;
        String[] p=raw.split(":");
        if(p.length!=4)return null;
        try{
            int m=Integer.parseInt(p[0]),w=Integer.parseInt(p[1]),a=Integer.parseInt(p[2]);
            long stamp=Long.parseLong(p[3]);
            if(m<0||m>=1440||w<0||w>2||a< -1||a>2||stamp<0||stamp>now||now-stamp>=MAX_AGE)return null;
            return new DeskQuiz(m,w,a,stamp);
        }catch(NumberFormatException e){return null;}
    }
}
