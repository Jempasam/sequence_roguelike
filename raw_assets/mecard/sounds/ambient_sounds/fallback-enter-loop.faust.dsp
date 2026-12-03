declare name "fallback-enter-loop";
declare description "small steps of one traveller coming, to loop";
declare duration "1.5";
declare fade "0";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = (crowd.walkSolo(2200, 1900, 3, t)) * 0.1153 * 1;
