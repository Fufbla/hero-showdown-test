// One spec per encounter. Each score has a close attack, ranged attack,
// field control, phase-two technique and signature. Values are in world pixels and seconds.
function fighter(key, title, colors, style, speed, keep, reach, evade, combo, sound, tip, moves) {
 const [ink,lit]=colors.split(' ').map(v=>'#'+v);
 return {key,title,ink,lit,style,speed,keep,reach,evade,combo,sound,tip,moves:
 moves.map(([name,pose,anchor,tell,detail],i)=>({name,pose,anchor,tell,detail,index:i}))};
}
export const cast=[
fighter('1','Shoreline brawler','87df25 ffd263','lumber',64,0,142,'brace',[3,0],[89,'triangle',.45],
'Jump the rolling lids and punish the long pause after a slam.',[
 ['Scrap Rake','swipe',[154,109],.74,'A long, one-sided claw swipe. Cross behind the shoulder.'],
 ['Can Toss','throw',[108,135],.85,'A tumbling tin follows a high arc and bounces once.'],
 ['Sludge Stomp','slam',[40,27],.87,'A short ring of muck breaks out on both sides.'],
 ['Lid Skipper','throw',[109,134],.77,'Two lids roll along the beach at different speeds. The monster closes in for a rake.'],
 ['Junk Tide','surge',[77,104],1.38,'Three piles of scrap erupt in sequence, then a single lid skims the sand. Jump the last wave.']]),
fighter('2','Briar ambusher','fb6547 d6ff65','weave',85,102,193,'step',[3,1],[244,'triangle',1.55],
'Stay just beyond the branch tips. Cross as soon as the roots retract.',[
 ['Branch Hook','branch',[140,98],.64,'A high branch cuts across the space in front. Slip underneath on the far side.'],
 ['Burr Wheel','thorns',[78,110],.71,'A spiny seed curves down toward your position.'],
 ['Creeping Briar','vine',[155,97],.77,'A low thorn creeper races along the soil. Jump or use a ledge.'],
 ['Root Snare','roots',[38,20],.78,'A root pierces the same patch twice before the next seed.'],
 ['Bramble Arch','roots',[30,24],1.34,'Paired hedges close in from the sides. Wait between them, then leave the center.']]),
fighter('3','Sludge heavyweight','5ac545 e3ff3f','stalk',78,0,137,'guard',[3,0],[68,'sawtooth',.58],
'Bait the armored dash. The gauntlets drop after the follow-through.',[
 ['Crusher','punch',[139,108],.68,'A short lunging fist catches ground targets.'],
 ['Caustic Fling','toxic',[74,116],.79,'A heavy, dripping slug splashes into a brief acid slick.'],
 ['Fault Line','slam',[55,24],.82,'Four ridges break the ground one after another.'],
 ['Tank Rush','punch',[122,108],.85,'A guarded shoulder charge ends with a close punch if you stay nearby.'],
 ['Foundry Rupture','hazard',[54,25],1.37,'Two vents open beside your position, followed by a wide central geyser. Wait for the side vents to close, then dash out.']]),
fighter('4','Burrowing duelist','bd4aff ff9adf','scuttle',112,104,212,'step',[3,0],[329,'square',.38],
'Watch the claws. A missed burrow leaves the claws exposed.',[
 ['Pincer Lock','claw',[105,69],.62,'Claws snap shut in a wedge in front of the shell.'],
 ['Barbed Sting','sting',[84,123],.67,'A curved barb darts from the tail toward the target.'],
 ['Cross Claws','clawCombo',[96,55],.79,'The forward claw cuts first, then the rear claw sweeps behind.'],
 ['Sand Tunnel','stingPattern',[100,75],.89,'Burrows to your position and erupts into a claw follow-up. Its carapace still takes damage.'],
 ['Amethyst Trap','stingPattern',[124,81],1.38,'Barbs rise in a zipper pattern around you. Escape along the open side before the tail bursts through.']]),
fighter('5','Venom kiter','be39ff b5fc44','feint',120,230,330,'step',[3,1],[474,'sine',.48],
'Close the gap after a backstep. Leap across the venom trail before the spit lands.',[
 ['Tendril Lash','vine',[150,107],.55,'A long tendril slashes at chest height.'],
 ['Viper Fang','thorns',[76,118],.63,'A pair of curved fangs travels in a shallow fork.'],
 ['Venom Breath','poison',[75,117],.8,'A short cone of venom lingers in front of the jaws.'],
 ['Shed Skin','roots',[50,28],.72,'Leaps back and leaves a poisonous molt where it stood. A fang volley follows.'],
 ['Orchid Plague','poison',[76,115],1.32,'Three arcing pods burst into violet pools at staggered intervals. Stand between the blooms.']]),
fighter('6','Void illusionist','a85aff f9baff','drift',115,175,293,'blink',[3,2],[182,'sine',2.15],
'Move through the shimmer before it resolves. Strike when the violet core opens.',[
 ['Phase Blade','blast',[96,109],.55,'A short blade of void light sweeps across the palm.'],
 ['Dark Matter','blast',[59,113],.71,'An unstable star zigzags above and below its aim line.'],
 ['Pulse Break','expansion',[30,44],.76,'Ground pulses split away from the caster in both directions.'],
 ['Mirror Step','debris',[34,137],.86,'Blinks across the target and shatters its old shadow before sending out pulses.'],
 ['Gravity Well','atomic',[36,29],1.49,'A collapsing void pulls grounded heroes inward. Jump free before the black center implodes.']]),
fighter('7','Furnace juggernaut','ff5b21 ffda62','piston',105,0,159,'guard',[3,1],[73,'square',.32],
'Vault over the piston. The reactor takes extra damage while it vents.',[
 ['Piston Fist','punch',[138,111],.61,'A telescoping fist drives straight out and retracts.'],
 ['Flare Salvo','pollution',[68,107],.8,'Three finned rockets leave the gauntlet in a timed burst.'],
 ['Molten Step','slam',[37,21],.8,'Lava fountains travel out from both feet.'],
 ['Blast Furnace','environment',[30,108],.86,'The suit braces and vents from both sides, then returns fire.'],
 ['Redline Meltdown','cataclysm',[13,100],1.55,'A chest beam burns a horizontal lane, then two vents split the floor at the target. Jump early and steer clear.']]),
fighter('8','Eclipse swordmaster','54edff ffd589','blink',151,105,196,'blink',[3,0],[277,'triangle',1.5],
'Watch the crescent, then the floor. Cross behind the blade after the teleport.',[
 ['Moon Cleave','cut',[112,110],.54,'A wide cyan crescent carves the front arc.'],
 ['Returning Moon','cast',[49,153],.73,'A spinning crescent passes you and returns on a higher line.'],
 ['Rift Choir','cast',[49,153],.87,'A pair of overhead rifts drop blades in a staggered crosscut.'],
 ['Crown Exchange','cut',[108,116],.87,'Teleports beyond your position, slices the abandoned lane and follows with a cleave.'],
 ['Total Eclipse','cast',[49,153],1.6,'The sky darkens. Twin solar pillars close on your position, then a lunar blade sweeps low from the throne. Jump between pillars.']]),
fighter('lightning','Storm conductor','438eff a7faff','strobe',133,176,292,'blink',[3,2],[731,'sawtooth',.28],
'Break the line to the raised hand. Wait for the first bolt, then cross behind it.',[
 ['Arc Palm','chainLightning',[77,119],.49,'An electrified palm discharges at close range.'],
 ['Prism Bolt','crystalBeam',[64,137],.65,'A forked bolt accelerates along the indicated line.'],
 ['Sky Needle','lightningStrike',[37,167],.76,'A narrow bolt strikes your position from above.'],
 ['Ground Circuit','conductive',[58,23],.79,'Low current runs out to a conductor, followed by a sky strike.'],
 ['Thunder Cadence','lightningStorm',[64,122],1.45,'Four thunderclaps alternate between the center and its flanks. Change lanes after each clap.']]),
fighter('air','Smog skirmisher','ef8047 dfefee','soar',141,187,325,'soar',[3,1],[135,'triangle',.69],
'Run under a dive and jump upstream when the funnel starts to pull.',[
 ['Soot Dive','pollutionClaw',[96,72],.64,'A diving claw skims the ground before rising again.'],
 ['Cinder Gust','gust',[78,93],.68,'A spiraling smoke vortex follows the slope of its aim.'],
 ['Low Ceiling','cloud',[29,69],.79,'Suspended smog punishes jumping over the cloud. Stay low.'],
 ['Backdraft','smog',[79,90],.8,'A falling cinder spreads a smoke bank as the monster rises to fire.'],
 ['Cyclone Alley','smogTornado',[23,52],1.39,'A tall, moving tornado draws you toward its base. Slip past it on a high jump or outrun it.']]),
fighter('styrodog','Pack hunter','ff383e cce9ff','hound',179,0,124,'step',[3,0],[105,'sawtooth',.35],
'Change direction once the paws leave the floor. Attack from behind on landing.',[
 ['Razor Paw','beastClaw',[100,67],.48,'Three claws strike across a short, low arc.'],
 ['Scrap Fetch','beastCombo',[91,86],.66,'A spinning toothed sprocket skips twice toward your position.'],
 ['Red Lunge','lunge',[118,65],.62,'The hound springs forward in a short straight line.'],
 ['Roof Pounce','leap',[50,60],.86,'A high leap crushes the landing spot, followed by a paw swipe.'],
 ['Kennel Break','beastCharge',[108,74],1.37,'The hound races past your position, pivots and tackles back through it. Time two separate jumps.']]),
fighter('sonic','Resonance bruiser','38bfff fff3b2','march',108,50,178,'guard',[3,2],[116,'sine',1.22],
'Jump low echoes. Stay inside the tusks after the first reverberation passes.',[
 ['Ivory Lift','tuskStrike',[97,87],.59,'An upward tusk strike covers the air in front.'],
 ['Echo Hoop','sonicShot',[75,117],.73,'A vertical sound ring expands on its way to you.'],
 ['Bass Drum','sonicRing',[84,79],.75,'A broad bass wave rolls along the floor.'],
 ['Cavern Ram','tuskCharge',[117,83],.77,'A braced charge cuts the distance before a bass wave.'],
 ['Standing Wave','sonicOverlap',[104,106],1.47,'Low echoes converge from opposite sides. A second high note catches a late jump. Land in time.']]),
fighter('styro','Field engineer','789afa f3fbff','retreat',97,254,360,'guard',[3,1],[543,'square',1.82],
'Let the foam rebound pass. Hit the suit while the lab equipment folds away.',[
 ['Pressure Seal','styroWall',[69,92],.59,'A curved foam shield forces space in front of the suit.'],
 ['Foam Spring','styroBounce',[84,107],.68,'A compressed foam cube ricochets three times.'],
 ['Floor Press','machineTrap',[72,53],.78,'A spring-loaded press rises beneath your location.'],
 ['Lab Screen','machinery',[32,129],.8,'A temporary shield cuts incoming damage and drops two presses before the rebound.'],
 ['Assembly Line','styroVolley',[87,105],1.43,'A staircase of foam blocks bounces toward you as alternating floor presses cycle. Cross after the first press.']]),
fighter('wastelander','Toxic gunslinger','d5e52d ff9143','draw',119,94,221,'counter',[3,0],[95,'triangle',.24],
'Hold your fire while the forearm glows. Punish the slow end of a spin.',[
 ['Iron Cross','legendPunch',[139,111],.54,'A heavy straight punch snaps forward.'],
 ['Quickdraw','toxicShot',[86,122],.61,'Two narrow tracer darts travel at different speeds.'],
 ['Dust Circle','toxicRing',[69,54],.7,'A corrosive ring sweeps around both boots.'],
 ['Outlaw Guard','legendSlam',[69,117],.84,'The gauntlet absorbs part of a hit and retaliates with a tracer. A punch follows at close range.'],
 ['High Noon','toxicCombo',[100,94],1.42,'The gunslinger spins through a moving cloud and fires in both directions at the end. Jump the spin and land behind a dart.']]),
fighter('venomis','Three-headed trapper','52eb63 e493ff','coil',117,171,270,'step',[3,2],[388,'triangle',1.91],
'Dodge the heads in order. The middle head cannot turn once it starts to spit.',[
 ['Split Vine','legendVine',[133,95],.6,'Two lashes strike the front at alternating heights.'],
 ['Twin Thorns','thornShot',[92,127],.74,'Offset heads spit paired thorns on converging paths.'],
 ['Acid Carpet','poisonPatch',[77,89],.83,'A pool spreads beneath the middle jaw and lingers.'],
 ['Vine Scissors','vinePair',[89,102],.81,'Opposing vines snap toward your position before the floor fills with acid.'],
 ['Hydra Bloom','poisonFan',[91,125],1.48,'Three mouths fire in sequence. The outside fangs cross above a delayed patch of poisonous flowers. Run beyond the crossing.']]),
fighter('atomdust','Solar reactor','ff7126 fff393','orbit',132,176,316,'blink',[3,1],[219,'sawtooth',1.72],
'Follow the orbit outward. Strike the exposed core when the solar rings disappear.',[
 ['Core Flare','atomicPulse',[50,106],.63,'A burst of heat surrounds the core.'],
 ['Helix Spark','atomicShot',[83,142],.73,'Two hot particles twist around the same axis.'],
 ['Fallout','radioactiveFall',[50,152],.84,'Three short-lived solar fragments fall in a spreading pattern.'],
 ['Orbital Cage','atomicRing',[68,98],.84,'A pair of rotating blades guards the reactor, then it fires a helix.'],
 ['Binary Sunrise','atomicStorm',[32,101],1.56,'Twin suns spiral outward, then collapse into two columns of fire. Leave their path before detonation.']])
];
export const byKey=Object.fromEntries(cast.map(f=>[f.key,f]));
export const keyOf=b=>b.legendaryId||String(b.region);
export const def=b=>byKey[keyOf(b)];
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const mix=(a,b,t)=>a+(b-a)*t;
export const bodyX=x=>clamp(x,350,1665);
export function origin(b,m=def(b).moves[b.attack.index]){
 return [b.x+b.face*m.anchor[0],b.y-m.anchor[1]];
}
