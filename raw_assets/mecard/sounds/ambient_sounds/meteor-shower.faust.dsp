declare name "meteor-shower";
declare description "shooting stars: several high whistles";
declare duration "2";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

whistle(u) = (os.osc(sfx.env.sweep(6000, 1500, u)) : sfx.filter.hpf(1000, 0.7)) * sfx.env.decay(5, u) * sfx.env.attack(0.05, u);

process(t) = (sfx.rand.scatter(5, seed, 0.9, 0.7, whistle) * 0.6) * 1.0766 * sfx.env.fadeio(0.005, 0.1, t);
