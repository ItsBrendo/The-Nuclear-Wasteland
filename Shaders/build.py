"""Writes the small files the shader loader looks for. python3 build.py [zip]"""
import os,sys,zipfile,json
R=os.path.dirname(os.path.abspath(__file__))+'/shaders'
P={ # program: (source, defines)
 'gbuffers_basic':('soft',['UNTEXTURED','UNLIT']),'gbuffers_line':('line',[]),'gbuffers_textured':('soft',[]),'gbuffers_textured_lit':('soft',[]),
 'gbuffers_skybasic':('skything',[]),'gbuffers_skytextured':('skything',['TEXTURED']),'gbuffers_clouds':('clouds',[]),
 'gbuffers_terrain':('solid',['TERRAIN']),'gbuffers_block':('solid',['BLOCK']),'gbuffers_entities':('solid',['MOB']),'gbuffers_hand':('solid',['HAND']),
 'gbuffers_water':('water',[]),'gbuffers_hand_water':('water',[]),'gbuffers_entities_translucent':('water',['MOB']),'gbuffers_block_translucent':('water',[]),
 'gbuffers_weather':('soft',['RAIN','COLOR_ONLY']),'gbuffers_armor_glint':('soft',['UNLIT','COLOR_ONLY']),'gbuffers_beaconbeam':('soft',['GLOWING']),'gbuffers_spidereyes':('soft',['GLOWING','EYES']),'gbuffers_damagedblock':('soft',['UNLIT','CRACK','COLOR_ONLY']),
 'shadow':('shadow',[]),'deferred':('deferred',[]),'composite':('air',[]),'composite1':('reflect',[]),'composite2':('bloom',['STAGE 0']),'composite3':('bloom',['STAGE 1']),'composite4':('bloom',['STAGE 2']),'composite5':('grade',[]),'final':('final',[])}
for d,w in (('',0),('world0',1)):
    os.makedirs(f'{R}/{d}',exist_ok=True)
    for n,(s,D) in P.items():
        for e,x in (('vsh','VSH'),('fsh','FSH')):
            open(f'{R}/{d}/{n}.{e}','w').write(('#version 330 core\n' if s=='line' else '#version 330 compatibility\n')+''.join(f'#define {k}\n' for k in [x]+(['WASTELAND'] if w else [])+D)+f'#include "/programs/{s}.glsl"\n')
if len(sys.argv)>1:
    with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED) as z:
        for a,_,F in sorted(os.walk(R)):
            for f in sorted(F): p=os.path.join(a,f); z.write(p,'shaders/'+os.path.relpath(p,R))
        for f in('README.txt','LICENSE.txt'):
            p=os.path.dirname(R)+'/'+f
            if os.path.exists(p): z.write(p,f)
