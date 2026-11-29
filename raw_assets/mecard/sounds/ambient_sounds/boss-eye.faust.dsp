declare name "boss-eye";
declare description "a red eye opens: a menacing low growl and a dull knock";
declare duration "1.6";

import("sfx.lib");

rise(u) = (sfx.noise.rumble(180) * 3 + os.osc(sfx.env.sweep(40, 70, u)) * 0.8) * sfx.env.fadeio(0.4, 0.3, u);
knock(u) = sfx.perc.thud(u) * 1.2 + sfx.perc.tom(60, u) * 0.6;

process(t) = (sfx.sequence.seqw2(4, rise, 6, knock, t)) * 0.1194 * sfx.env.fadeio(0.005, 0.1, t);
