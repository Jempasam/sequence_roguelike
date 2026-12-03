declare name "rockfall";
declare description "rocks fall and roll";
declare duration "2";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

hit(f, u) = sfx.impact.stone(f, 0.8, u) * 1.5;

process(t) = ((sfx.sequence.seq3(hit(120), hit(90), hit(70), t) + sfx.impact.roll_hits(5, seed, 0.3, sfx.impact.stone, 400, t) * 0.5) : sfx.filter.lpf(1500, 0.7)) * 0.5716 * sfx.env.fadeio(0.005, 0.1, t);
