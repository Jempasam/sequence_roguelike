declare name "avalanche";
declare description "snow slides down in three waves";
declare duration "3";

import("sfx.lib");

wave(g, u) = (sfx.noise.brown : sfx.filter.lpf(500, 0.7)) * 3 * sfx.env.ad(0.5, u) * g;

process(t) = ((sfx.sequence.seq3(wave(0.4), wave(0.7), wave(1), t) + sfx.weather.gust(t) * 0.15) : sfx.fx.reverb(0.8, 0.25)) * 0.1005 * sfx.env.fadeio(0.005, 0.1, t);
