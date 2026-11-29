declare name "fallback-swap-loop";
declare description "brisk small steps of one traveller, to loop";
declare duration "1.5";
declare fade "0";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = (crowd.walkSolo(2400, 2000, 4, t)) * 0.104 * 1;
