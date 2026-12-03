declare name "fallback-group-swap-loop";
declare description "the patter of a group crossing, to loop";
declare duration "1.5";
declare fade "0";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = (crowd.walkGroup(t)) * 0.0993 * 1;
