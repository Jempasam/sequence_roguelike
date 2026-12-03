declare name "fallback-group-enter-out";
declare description "two small knocks as a group arrives";
declare duration "0.6";

import("sfx.lib");

knock(u) = sfx.impact.wood(800, 0.3, u);
knock2(u) = sfx.impact.wood(650, 0.3, u);

process(t) = (sfx.sequence.part(0, 0.45, knock, t) * 0.6 + sfx.sequence.part(0.3, 0.8, knock2, t) * 0.4) * 0.7981 * sfx.env.fadeio(0.005, 0.1, t);
