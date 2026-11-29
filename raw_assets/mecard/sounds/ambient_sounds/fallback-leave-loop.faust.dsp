declare name "fallback-leave-loop";
declare description "small duller steps of one traveller going away, to loop";
declare duration "1.5";
declare fade "0";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = (crowd.walkSolo(1800, 1500, 3, t) : sfx.filter.lpf(1800, 0.7)) * 0.1726 * 1;
