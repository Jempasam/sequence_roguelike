declare name "snow-geese-loop";
declare description "far honking, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = (sfx.life.birds(3, seed, 380, 620, t) : sfx.filter.lpf(3000, 0.7)) * 2.0047 * 1;
