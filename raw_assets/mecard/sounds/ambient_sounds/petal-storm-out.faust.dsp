declare name "petal-storm-out";
declare description "the wind of the petals falls";
declare duration "1.5";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.sweep_bp(900, 300, 1, t)) * 5 * sfx.env.decay(3, t)) * 1.6109 * sfx.env.fadeio(0.005, 0.1, t);
