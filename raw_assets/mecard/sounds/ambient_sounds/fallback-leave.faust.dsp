declare name "fallback-leave";
declare description "a traveller leaves: small steps that go away";
declare duration "1.5";

import("sfx.lib");
crowd = library("lib/crowd.lib.dsp");


process(t) = ((sfx.sequence.every(2, sfx.sequence.seq2(crowd.tap(2200), crowd.tap(1900)), t) : sfx.filter.sweep_lp(3500, 700, 0.7, t)) * sfx.env.lin(1, 0.2, t)) * 0.1829 * sfx.env.fadeio(0.005, 0.1, t);
