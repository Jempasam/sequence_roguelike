declare name "meteorite";
declare description "a meteorite falls: a whistle, then an impact";
declare duration "2.2";

import("sfx.lib");

whistle(u) = os.osc(sfx.env.sweep(4000, 300, u)) * sfx.env.attack(0.1, u) * 0.4;
crash(u) = sfx.retro.explosion(u) * 0.7 + sfx.perc.boom(u) * 0.7;

process(t) = (sfx.sequence.seqw2(4, whistle, 6, crash, t)) * 0.5273 * sfx.env.fadeio(0.005, 0.1, t);
