declare name "lost-coin";
declare description "a coin rolls and glints";
declare duration "1.5";

import("sfx.lib");

hit(u) = sfx.impact.metal(2500, 0.7, u);
tumble(u) = sfx.impact.bounce(4, 0.5, hit, u);
glint(u) = sfx.retro.coin(u) * 0.5;

process(t) = (sfx.sequence.seqw2(4, tumble, 2, glint, t)) * 1.1942 * sfx.env.fadeio(0.005, 0.1, t);
