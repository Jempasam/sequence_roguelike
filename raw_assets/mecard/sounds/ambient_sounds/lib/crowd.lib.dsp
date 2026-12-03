declare name "crowd";
declare description "footfalls of travellers: a footstep, small taps of steps for one or for a group, for the ambient sounds of the traffic";

import("sfx.lib");

scuff = library("../../lib/scuff.lib.dsp");

step(seed, f, t) = scuff.rub_noise(seed, f * 0.8, f * 1.3, 120)
    * sfx.env.attack(0.1, t) * sfx.env.decay(5, t) * 9;

tap(f, t) = ((sfx.noise.white : sfx.filter.bpf(f, 1.2) : sfx.filter.lpf(3000, 0.7)) * 6 + os.osc(sfx.env.sweep(260, 140, t)) * 0.25)
    * sfx.env.attack(0.02, t) * sfx.env.decay(30, t);

walkSolo(f1, f2, n, t) = sfx.sequence.every(n, sfx.sequence.seq2(tap(f1), tap(f2)), t);

walkGroup(t) = sfx.sequence.every(5, tap(1400), t) * 0.5
    + sfx.sequence.every(6, tap(1700), t) * 0.5
    + sfx.sequence.every(7, tap(2000), t) * 0.5
    + (sfx.noise.pink : sfx.filter.bpf(2500, 0.8)) * 0.3;
