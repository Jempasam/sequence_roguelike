declare name "last-heart-soul";
declare description "a soul is pulled back into its body: a pull and a snap";
declare duration "1";

import("sfx.lib");

pull(u) = os.osc(sfx.env.sweep(300, 1200, u)) * 0.4 * sfx.env.attack(0.2, u);
snap(u) = sfx.perc.clap(u) * 0.8;

process(t) = (sfx.sequence.seqw2(4, pull, 1, snap, t) : sfx.fx.reverb(0.8, 0.25)) * 0.3648 * sfx.env.fadeio(0.005, 0.1, t);
