declare name "lightning";
declare description "a flash: a sharp crack, then thunder";
declare duration "2.8";

import("sfx.lib");


process(t) = (sfx.weather.thunder_rich(t) * 0.6 + (sfx.noise.white : sfx.filter.hpf(3000, 0.7)) * sfx.env.decay(70, t) * 0.5) * 0.9596 * sfx.env.fadeio(0.005, 0.1, t);
