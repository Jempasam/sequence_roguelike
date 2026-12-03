declare name "usable-eject";
declare description "something to use is tossed out: a lighter, tinkling bounce";
declare duration "1.1";

import("sfx.lib");

toss(u) = sfx.retro.jump(u) * 0.3;
hit(u) = sfx.impact.plastic(700, 0.6, u);
drop(u) = sfx.impact.bounce(3, 0.5, hit, u);
note(u) = sfx.inst.marimba(1047, u) * 0.5;

process(t) = (sfx.sequence.seqw3(1, toss, 2, drop, 1, note, t)) * 0.6562 * sfx.env.fadeio(0.005, 0.1, t);
