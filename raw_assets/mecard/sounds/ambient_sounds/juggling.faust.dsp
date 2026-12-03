declare name "juggling";
declare description "a unit juggles with what it carries: a rhythm of catches";
declare duration "1";

import("sfx.lib");

hit(u) = sfx.impact.wood(650, 0.6, u);

process(t) = (sfx.sequence.euclid(3, 8, 0, hit, t)) * 0.9377 * sfx.env.fadeio(0.005, 0.1, t);
