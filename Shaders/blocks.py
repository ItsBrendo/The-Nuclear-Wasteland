"""Writes shaders/block.properties from blocks.json, a list of every block in the 1.0 pack."""
import json,re,os,collections
R=os.path.dirname(os.path.abspath(__file__)); d=json.load(open(R+'/blocks.json')); G=collections.defaultdict(list)
for k,v in d.items():
    mn,mx,c,p=v.split(',',3); mn,mx=int(mn),int(mx); p=p.split(); n=k.split(':')[1]; m=k.split(':')[0]; K=k[10:] if m=='minecraft' else k
    if k=='minecraft:water': G[10030].append(K); continue
    if 'potted' in n: continue
    lamp=re.search(r'lamp|lantern|torch|froglight|shroomlight|sculk_gleam|fire|lava|magma|glowstone|portal|beacon|end_rod|glow|candle|corundum|crystal|quartz_fixture|vibrant|biolight|rose_quartz|bulb|nixie|corium|ender_air|dreadlamp|lumium|ice_lily|lily_flower|pixie|laser|tape_deck|console|sea_pickle|crying|gleam|amber|conduit|fumarole|experience',n) and not re.search(r'furnace',n)
    if n in('lava','lava_cauldron','fire','soul_fire','magma_block') or 'corium' in n: G[10010].append(K); continue
    plant=re.search(r'Bush|Crop|Flower|Sapling|TallGrass|HighGrass|DoublePlant|Fern|DoubleWater|GlowingGrass|GlowingFlowers|Roots',c) and not re.search(r'Pot|Chorus|Coral|MangroveRoots|GrassBlock$',c)
    if mx>=5 or (lamp and mx>0):
        s=':lit=true' if 'lit' in p else ':active=true' if 'active' in p else ''
        G[10010 if lamp and not s=='' and m!='mekanism' or lamp and not s else 10011].append(K+s); 
        if not plant or not s: continue
        continue
    if re.search(r'uranium|thorium|plutonium|radioactive|nuclear_waste|waste_barrel|fuel_cell|fission_reactor_controller|radaway|californium|neptunium|americium|curium|polonium|radium|refined_obsidian',n) and not re.search('fluid|stairs|slab',n): G[10011].append(K); continue
    if 'Leaves' in c or 'leaves' in n or 'Vine' in c: G[10002].append(K); continue
    if plant:
        if 'half' in p: G[10001].append(K+':half=lower'); G[10003].append(K+':half=upper')
        else: G[10001].append(K)
        continue
    if k=='biomesoplenty:blood' or (re.search(r'iron|steel|copper|osmium|bronze|lead|titanium|aluminum|desh|ostrum|calorite|_casing|metal|brass|zinc|tin_block|gold_block',n) and not re.search(r'ore|raw|fluid|rail|leaded|oxidi|weathered|rust|wire|pipe|cable|door|bars|chain|crop|stairs_.*wood|environment',n)): G[10020].append(K)
T={10001:'plants that sway from the root',10002:'leaves and vines',10003:'upper halves of tall plants',10010:'lamps, fire and lava',10011:'machines and ores: only the bright coloured parts glow',10020:'metal and blood, slightly shiny',10030:'water'}
with open(R+'/shaders/block.properties','w') as f:
    for i in sorted(G): f.write(f'# {T[i]}\nblock.{i}='+' '.join(G[i])+'\n\n'); print(i,len(G[i]),G[i][:6])
open(R+'/shaders/entity.properties','w').write('entity.10101=lightning_bolt\n')
