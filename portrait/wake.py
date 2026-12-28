"""Draw an expert run from Wake Circuit's capture frames and matching gate log."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw
from render import W, H, FPS, WARM, CYAN, DARK, LIGHT, vignette, label, render


def frames(folder):
    log=json.loads((folder/'lap.json').read_text())
    if (len(log)!=341 or log[0]['hits']!=25 or log[-1]['hits']!=32 or
        not log[-1]['ended'] or any(row['gate']!=row['hits'] for row in log)):
        raise ValueError("Expected the final seven gates of the expert run on route 2176")
    previous=None
    flash=-36
    for n in range(16*FPS):
        idx=min(n,len(log)-1)
        data=log[idx]
        with Image.open(folder/f'{idx:04d}.jpg') as source:
            frame=source.convert('RGB').resize((W,H),Image.Resampling.LANCZOS)
        done=data['ended']
        t=data['time']
        vignette(frame,215,235)
        d=ImageDraw.Draw(frame)
        hit=data['hits']
        if previous is not None and hit!=previous:
            flash=n
        previous=hit
        label(d,74,182,'WAKE CIRCUIT','slant',61,WARM,560,'lm',1)
        label(d,902,183,'ROUTE 2176','mono',31,CYAN,270,'rm',1)
        for i in range(7):
            x=75+i*119
            d.rectangle((x,245,x+106,256),CYAN if i<hit-25 else '#706077')
        label(d,74,305,'EXPERT PILOT   /   '+data['view'].upper(),'mono',29,WARM,644,'lm',1)
        label(d,902,304,f"{int(t//60)}:{t%60:05.2f}",'mono',38,WARM,250,'rm',1)
        if n<42:
            label(d,483,444,'7 GATES LEFT','slant',113,WARM,842,'mm',2)
            label(d,483,538,'Can it clear all 32?','text',52,CYAN,800,'mm',1)
        if n-flash<14 and not done:
            label(d,484,526,data['last'].upper(),'slant',84,CYAN,760,'mm',2)
        if not done:
            label(d,77,1460,f'{hit} / 32','title',103,WARM,453,'lm',2)
            label(d,898,1476,f"{data['kph']:.0f} KM/H",'mono',46,CYAN,355,'rm',2)
            d.line((80,1535,901,1535),CYAN,3)
            label(d,80,1588,'GATES CLEARED','mono',30,WARM,420,'lm',1)
            label(d,897,1588,f"{data['points']:,} PTS",'mono',30,WARM,345,'rm',1)
        else:
            label(d,481,462,'32 / 32','slant',145,LIGHT,760,'mm',2)
            label(d,483,1408,'BEAT 1:08.28','slant',112,WARM,827,'mm',2)
            label(d,483,1524,'Try route 2176.','text',57,CYAN,820,'mm',2)
        yield frame


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames',type=Path)
    parser.add_argument('music',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    render(args.output,args.music,frames(args.frames),16*FPS)
