declare name "steam-vent-out";
declare description "the last jet of steam";
declare duration "1";

import("sfx.lib");


process(t) = ((sfx.noise.white : sfx.filter.bpf(5000, 1)) * 5 * sfx.env.decay(5, t) * sfx.env.attack(0.1, t) * 0.3) * 0.6054 * sfx.env.fadeio(0.005, 0.1, t);
