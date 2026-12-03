declare name "fallback-group-enter-loop";
declare description "the patter of a group coming, to loop";
declare duration "1.5";
declare fade "0";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = (crowd.walkGroup(t)) * 0.0993 * 1;
