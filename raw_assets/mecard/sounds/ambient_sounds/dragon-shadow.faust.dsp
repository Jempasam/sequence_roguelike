declare name "dragon-shadow";
declare description "a dragon passes: two heavy wingbeats";
declare duration "1.8";

import("sfx.lib");

beat(u) = (sfx.perc.tom(75, u) + sfx.perc.boom(u) * 0.3 : sfx.filter.lpf(280, 0.7)) * 1.2;

process(t) = (sfx.sequence.seq2(beat, beat, t) * 0.8) * 0.4865 * sfx.env.fadeio(0.005, 0.1, t);
