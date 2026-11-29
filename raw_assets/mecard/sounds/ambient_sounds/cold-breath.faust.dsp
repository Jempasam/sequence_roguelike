declare name "cold-breath";
declare description "a breath of vapor in the cold";
declare duration "0.9";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.bpf(1000, 1)) * 5 * sfx.env.fadeio(0.3, 0.5, t) * 0.6) * 2.6125 * sfx.env.fadeio(0.005, 0.1, t);
