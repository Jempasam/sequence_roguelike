declare name "item-eject";
declare description "an item is tossed out and bounces";
declare duration "1.1";

import("sfx.lib");

toss(u) = sfx.retro.jump(u) * 0.3;
hit(u) = sfx.impact.wood(500, 0.7, u);
drop(u) = sfx.impact.bounce(3, 0.5, hit, u);

process(t) = (sfx.sequence.seqw2(1, toss, 3, drop, t)) * 0.9163 * sfx.env.fadeio(0.005, 0.1, t);
