declare name "campfire-loop";
declare description "a campfire, to loop";
declare duration "4";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = (sfx.fire.flame(14, seed, t)) * 0.5716 * 1;
