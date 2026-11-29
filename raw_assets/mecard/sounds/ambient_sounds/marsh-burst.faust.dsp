declare name "marsh-burst";
declare description "a fat bubble swells and bursts";
declare duration "0.9";

import("sfx.lib");

swell(u) = sfx.water.bubble(160, u) * 1.5;
burst(u) = sfx.nature.splash(u) : sfx.filter.lpf(1000, 0.7);

process(t) = (sfx.sequence.seqw2(3, swell, 2, burst, t)) * 0.7195 * sfx.env.fadeio(0.005, 0.1, t);
