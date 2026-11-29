declare name "coin-toss";
declare description "two heroes toss a coin: a coin spins, then is caught";
declare duration "0.9";

import("sfx.lib");

spin(u) = sfx.retro.coin(u) * 0.5;
catch(u) = sfx.impact.metal(1800, 0.8, u) * 0.4;

process(t) = (sfx.sequence.seqw2(2, spin, 1, catch, t)) * 2.5531 * sfx.env.fadeio(0.005, 0.1, t);
