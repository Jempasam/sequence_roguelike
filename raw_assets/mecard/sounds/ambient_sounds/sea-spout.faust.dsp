declare name "sea-spout";
declare description "the sea spouts a column of foam twice";
declare duration "1.9";

import("sfx.lib");

spout(u) = sfx.water.splash_big(u) * 0.8 + (sfx.noise.white : sfx.filter.hpf(2000, 0.7)) * sfx.env.decay(5, u) * 0.2;

process(t) = (sfx.sequence.seq2(spout, spout, t)) * 1.5208 * sfx.env.fadeio(0.005, 0.1, t);
