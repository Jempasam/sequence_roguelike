declare name "hail-loop";
declare description "dense hail, to loop";
declare duration "2.4";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

ice(u) = sfx.impact.plastic(2500, 0.8, u);

process(t) = (sfx.rand.scatter(25, seed, 0.9, 0.7, ice) * 0.7) * 0.8454 * 1;
