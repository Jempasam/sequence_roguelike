declare name "giant-monster-shadow-loop";
declare description "heavy repeated steps, to loop";
declare duration "2.4";
declare fade "0";

import("sfx.lib");

tread(u) = sfx.perc.thud(u) * 1.2 + sfx.impact.stone(70, 0.3, u) * 0.8;

process(t) = (sfx.sequence.every(3, tread, t)) * 0.3141 * 1;
