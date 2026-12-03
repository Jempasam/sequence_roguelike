declare name "fallback-group-leave-loop";
declare description "the patter of a group going away, to loop";
declare duration "1.5";
declare fade "0";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = (crowd.walkGroup(t) : sfx.filter.lpf(1800, 0.7)) * 0.1486 * 1;
