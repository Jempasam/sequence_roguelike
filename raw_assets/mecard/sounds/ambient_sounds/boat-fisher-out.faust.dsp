declare name "boat-fisher-out";
declare description "the line plops in the water";
declare duration "1";

import("sfx.lib");


process(t) = (sfx.water.drop(600, t) * 1.2 + sfx.impact.cloth(0.2, t) * 0.4) * 0.7622 * sfx.env.fadeio(0.005, 0.1, t);
