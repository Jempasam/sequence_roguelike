declare name "fallback-enter-out";
declare description "a small knock at the end of the way";
declare duration "0.4";

import("sfx.lib");


process(t) = (sfx.impact.wood(800, 0.3, t) * 0.6) * 0.7113 * sfx.env.fadeio(0.005, 0.1, t);
