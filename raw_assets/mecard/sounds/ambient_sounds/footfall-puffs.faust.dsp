declare name "footfall-puffs";
declare description "a step raises a small puff";
declare duration "0.3";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = (crowd.step(1, 350, t) : sfx.filter.lpf(700, 0.7)) * 0.4809 * sfx.env.fadeio(0.005, 0.1, t);
