declare name "butterflies";
declare description "butterflies: a light flutter";
declare duration "1";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.bpf(2500, 1)) * 5 * (os.osc(12) * 0.5 + 0.5) * sfx.env.fadeio(0.3, 0.5, t) : sfx.fx.pan(0.5 + 0.3 * os.osc(3))) : (*(1.8495 * sfx.env.fadeio(0.005, 0.1, t)), *(1.8495 * sfx.env.fadeio(0.005, 0.1, t)));
