declare name "snow-cap";
declare description "snow falls off a head: a soft flop";
declare duration "0.5";

import("sfx.lib");


process(t) = (sfx.impact.cloth(0.15, t) : sfx.filter.lpf(800, 0.7)) * 1.0766 * sfx.env.fadeio(0.005, 0.1, t);
