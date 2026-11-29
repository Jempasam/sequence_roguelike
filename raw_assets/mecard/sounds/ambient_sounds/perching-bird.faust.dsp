declare name "perching-bird";
declare description "a bird lands on a head: a chirp and a flap";
declare duration "1";

import("sfx.lib");

chirp(u) = sfx.life.bird(3200, u);
flap(u) = sfx.impact.cloth(0.1, u) * 0.5;

process(t) = (sfx.sequence.seqw2(2, chirp, 1, flap, t)) * 2.0047 * sfx.env.fadeio(0.005, 0.1, t);
