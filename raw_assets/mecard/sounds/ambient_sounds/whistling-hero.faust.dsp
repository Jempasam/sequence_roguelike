declare name "whistling-hero";
declare description "a hero whistles a few notes";
declare duration "1.2";

import("sfx.lib");


process(t) = (sfx.sequence.arp3(1047, 1319, 1568, sfx.inst.flute, t)) * 0.6487 * sfx.env.fadeio(0.005, 0.1, t);
