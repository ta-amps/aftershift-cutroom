"""Render the four portrait edits from supplied local footage and mixed stereo tracks."""
from pathlib import Path
from functools import lru_cache
import argparse
import os
import subprocess as sp
import math
import tempfile
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 24
FF = os.environ.get('FFMPEG', 'ffmpeg')
WARM = '#fcfaf2'
ACID = '#dbff5c'
CYAN = '#8fffe4'
LIGHT = '#f3ce81'
DARK = '#0a0e14'
TYPE = Path('/System/Library/Fonts')
FONTS = {
    'title': ('Avenir Next Condensed.ttc', 8),
    'slant': ('Avenir Next Condensed.ttc', 9),
    'text': ('Avenir Next.ttc', 2),
    'bold': ('Avenir Next.ttc', 0),
    'mono': ('Menlo.ttc', 0),
    'book': ('Supplemental/Georgia.ttf', 0),
    'italic': ('Supplemental/Georgia Italic.ttf', 0)
}


@lru_cache(maxsize=80)
def face(style, size):
    filename, index = FONTS[style]
    return ImageFont.truetype(str(TYPE / filename), size, index=index)


def label(d, x, y, text, style='text', size=46, color=WARM, width=875, anchor='mm', outline=0):
    while size > 16 and d.textlength(text, font=face(style, size)) > width:
        size -= 1
    d.text((x,y), text, fill=color, font=face(style,size), anchor=anchor,
           stroke_width=outline, stroke_fill='#0c1219')


@lru_cache(maxsize=4)
def shade(top, bottom):
    mask = Image.new('L', (1, H))
    mask.putdata([round(top*max(0,1-y/700)**1.35 + bottom*max(0,1-(H-y)/940)**1.25)
                  for y in range(H)])
    return mask.resize((W,H))


def vignette(frame, top=190, bottom=230):
    frame.paste((5,9,16), (0,0,W,H), shade(top,bottom))


def decode(path, vf, count, start=0):
    args = [FF, '-nostdin', '-v','error','-threads','2','-ss',str(start),'-i',str(path),
            '-filter_threads','2','-an','-vf',vf,'-frames:v',str(count),'-f','rawvideo',
            '-pix_fmt','rgb24','-']
    with sp.Popen(args, stdout=sp.PIPE) as reader:
        for _ in range(count):
            raw = reader.stdout.read(W*H*3)
            if len(raw) != W*H*3:
                raise ValueError(f'{path.name} ended early')
            yield Image.frombytes('RGB',(W,H),raw)
        if reader.wait():
            raise RuntimeError(f'Could not decode {path.name}')


def portrait(path, count):
    return decode(path,'fps=24,scale=-2:1920:flags=lanczos,crop=1080:1920',count)


SCRIPT = [
    (1.40,3.95,'The city went under','forty years ago.'),
    (4.85,8.22,'Every night, one light','still crosses the harbor.'),
    (9.22,11.78,'We built her','to carry passengers.'),
    (12.10,15.05,'Nobody ever told her','to stop.'),
    (17.15,19.53,'And tonight,','for the first time,'),
    (19.68,21.87,'somebody rang the bell.','')
]


def crossing(assets):
    for n, frame in enumerate(portrait(assets/'manta.mp4',24*FPS)):
        t = n/FPS
        vignette(frame,165,240)
        d = ImageDraw.Draw(frame)
        if t < 4.65:
            label(d,520,217,'U N D E R T O W     /     0 1', 'mono',28,LIGHT,780)
            label(d,520,298,'The Last Crossing','book',85,WARM,874,outline=1)
        else:
            label(d,90,194,'UNDERTOW    /    01','mono',27,WARM,730,'lm',1)
        for a,b,first,second in SCRIPT:
            if a <= t < b:
                label(d,510,1430,first,'text',57,WARM,856,outline=2)
                label(d,510,1506,second,'text',57,WARM,856,outline=2)
        if 21.95 <= t:
            label(d,509,1442,'Who got on?','italic',75,WARM,800,outline=2)
        yield frame


def stillwater(assets):
    for n, frame in enumerate(portrait(assets/'lantern.mp4',24*FPS)):
        t = n/FPS
        vignette(frame,155,190)
        d = ImageDraw.Draw(frame)
        label(d,88,185,'L A N T E R N   R E A C H','mono',27,WARM,810,'lm',1)
        if t<4.85:
            label(d,498,1380,'Stay for the light.','italic',79,WARM,830,outline=2)
        elif t>20.0:
            label(d,498,1380,'Dawn or dusk?','book',82,WARM,830,outline=2)
        d.line((92,1540,907,1540),'#647682',2)
        px=92+round(815*t/24)
        d.line((92,1540,px,1540),WARM,4)
        d.ellipse((px-6,1534,px+6,1546),fill=WARM)
        label(d,92,1590,'CHILLSTEP   /   24 SECONDS','mono',25,WARM,740,'lm',1)
        yield frame


def render(path, sound, frames, count):
    path.parent.mkdir(exist_ok=True, parents=True)
    if path.exists():
        raise FileExistsError(path)
    with tempfile.TemporaryDirectory(dir=path.parent) as td:
        tmp=Path(td)/'encode.mp4'
        cmd=[FF,'-v','error','-f','rawvideo','-pixel_format','rgb24','-video_size','1080x1920',
             '-framerate','24','-i','-','-i',str(sound),'-map','0:v','-map','1:a',
             '-t',str(count/FPS),'-c:v','libx264','-preset','veryfast','-crf','17',
             '-threads','3','-pix_fmt','yuv420p','-g','48','-c:a','aac','-b:a','192k',
             '-ar','48000','-ac','2','-movflags','+faststart',str(tmp)]
        with sp.Popen(cmd,stdin=sp.PIPE) as writer:
            actual=0
            for actual, frame in enumerate(frames,1):
                writer.stdin.write(frame.tobytes())
                if actual%96==0:
                    print(path.name, actual, '/', count,flush=True)
            writer.stdin.close()
            if writer.wait() or actual!=count:
                raise RuntimeError('Incomplete encode')
        os.link(tmp, path)



def pane(source, width, height, start, duration):
    args = [FF,'-v','error','-nostdin','-threads','2','-ss',str(start),'-i',str(source),
            '-an','-filter_threads','1','-vf',
            f'fps=24,scale={width}:{height}:force_original_aspect_ratio=increase:flags=lanczos,crop={width}:{height}',
            '-frames:v',str(duration*FPS),'-pix_fmt','rgb24','-f','rawvideo','-']
    with sp.Popen(args,stdout=sp.PIPE) as reader:
        for _ in range(duration*FPS):
            raw=reader.stdout.read(width*height*3)
            if len(raw)!=width*height*3:
                raise ValueError(f'Incomplete section from {source.name}')
            yield Image.frombytes('RGB',(width,height),raw)
        if reader.wait():
            raise RuntimeError(source.name)


def compare(assets):
    cues=[
        (3,'“MAKE IT LOOK REAL”','What do you tell Claude next?'),
        (5,'FOLLOW THE LIGHT','Look at the edge of the glass.'),
        (6.65,'CLEAR COAT','Let lamps travel across the paint.'),
        (8.45,'TIRE SPRAY','Add a thin mist behind the wheels.'),
        (9.95,'WET REFLECTIONS','Reflection scale   0.25 to 0.50'),
        (11.45,'MATCH THE CAMERA','Compare the same frame twice.'),
        (16,'COMMENT   X','Get the Switchyard settings.')
    ]
    a=pane(assets/'before.mp4',1080,834,0,16)
    b=pane(assets/'after.mp4',1080,834,0,16)
    for n,(before,after) in enumerate(zip(a,b)):
        t=n/FPS
        frame=Image.new('RGB',(W,H),DARK)
        frame.paste(before,(0,0))
        frame.paste(after,(0,1086))
        vignette(frame,115,155)
        d=ImageDraw.Draw(frame)
        for y,txt,color in [(142,'BEFORE',WARM),(1138,'AFTER',ACID)]:
            d.rectangle((64,y,238,y+57),color)
            label(d,151,y+29,txt,'bold',29,DARK,158)
        d.rectangle((0,833,int(W*n/(16*FPS-1)),839),ACID)
        _,title,detail=next(c for c in cues if t<c[0])
        label(d,498,922,title,'title',84,ACID if t>=11.45 else WARM,850)
        label(d,498,1010,detail,'text',43,WARM,862)
        yield frame


def replay(assets):
    # The second angle is a synchronized detail crop of the wide shot.
    # Hard cuts follow the eight two-second musical bars.
    segments=[(7,2,'REAR'),(0,4,'CHASE'),(18,2,'HIGH'),(12,2,'SIDE'),
              (4,2,'LOW'),(8,2,'REAR'),(20,2,'HIGH')]
    n=0
    for start,seconds,angle in segments:
        top=pane(assets/'rush.mp4',W,1080,start,seconds)
        bottom=pane(assets/'rush.mp4',W,704,start,seconds)
        for j,(detail,wide) in enumerate(zip(top,bottom)):
            frame=Image.new('RGB',(W,H),DARK)
            frame.paste(detail)
            frame.paste(wide,(0,1216))
            vignette(frame,190,114)
            d=ImageDraw.Draw(frame)
            d.polygon([(67,150),(248,150),(230,209),(49,209)],ACID)
            label(d,149,179,'REPLAY','title',36,DARK,142)
            label(d,274,178,'S W I T C H Y A R D   /   0 1','mono',25,WARM,600,'lm',1)
            if n<48:
                label(d,60,285,'ONE MORE RUN','slant',109,WARM,885,'lm',2)
            elif n>=336:
                label(d,64,279,'CHASE OR SIDE?','slant',97,WARM,875,'lm',2)
            d.rectangle((0,1075,int(W*n/383),1082),ACID)
            for i in range(9):
                x=round(i*W/8)
                d.line((x,1074,x,1098),WARM,3)
            label(d,70,1146,'CAM   /   '+angle,'title',49,WARM,420,'lm')
            src=start*FPS+j
            label(d,900,1147,f'00:{src//FPS:02d}:{src%FPS:02d}   24F','mono',36,ACID,426,'rm')
            n+=1
            yield frame


CUTS={'compare':(compare,16),'replay':(replay,16),'crossing':(crossing,24),'stillwater':(stillwater,24)}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cut',choices=CUTS)
    parser.add_argument('assets',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    generator,duration=CUTS[args.cut]
    render(args.output,args.assets/(args.cut+'.wav'),generator(args.assets),duration*FPS)
