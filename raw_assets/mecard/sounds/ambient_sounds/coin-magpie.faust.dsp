declare name "coin-magpie";
declare description "a crow snatches a coin: a dive, a caw and a chink";
declare duration "1.3";

import("sfx.lib");

dive(u) = os.osc(sfx.env.sweep(2400, 500, u)) * 0.3 * sfx.env.ad(0.2, u);
caw(u) = sfx.voice.grunt(300, u);
coin(u) = sfx.retro.coin(u) * 0.5;

process(t) = (sfx.sequence.seq3(dive, caw, coin, t)) * 0.8955 * sfx.env.fadeio(0.005, 0.1, t);
