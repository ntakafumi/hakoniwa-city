#!/usr/bin/env python3
"""Clip the CC BY Tokyo road-tree inventory to a saved raw map; no runtime API."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path

URL = 'https://www.opendata.metro.tokyo.lg.jp/kensetsu/tokyo_gairoju.csv'
CATALOG = 'https://spec.api.metro.tokyo.lg.jp/spec/t000014d2000000029-d9778d0a279f60640ad6ce0f800855b4-0'
CREDIT = {'text': '東京都建設局 都道の街路樹（23区、2020–2023年度調査、加工） / Tokyo Metropolitan Government — adapted',
          'link': CATALOG}

def metric(value, low, high):
    try:
        x = float(value)
        return x if low <= x <= high else None
    except (ValueError, TypeError):
        return None

def clip(path, raw):
    center=raw['center']; lat,lon=center; size=raw['size']; points=[]
    east=111320*math.cos(lat*math.pi/180)
    checksum=hashlib.sha256(path.read_bytes()).hexdigest()
    with path.open(encoding='cp932',newline='') as f:
        for serial,row in enumerate(csv.DictReader(f),1):
            # Mid-size plant inventories do not represent mature street trees.
            if row.get('区分')!='高木': continue
            y=metric(row.get('緯度'),-90,90); x=metric(row.get('経度'),-180,180)
            if x is None or y is None:continue
            px,pz=(x-lon)*east,(lat-y)*111132
            if max(abs(px),abs(pz))>=size/2-1:continue
            height=metric(row.get('樹高(m)'),1,85);crown=metric(row.get('枝張(m)'),.4,35)
            circumference=metric(row.get('幹周(cm）'),1.8*math.pi,320*math.pi)
            p={'id':f'tokyo-gairoju-row-{serial}','x':round(px,2),'z':round(pz,2),
               'species':row['樹種'].strip(),'source':'東京都建設局 都道の街路樹 2020–2023年度調査',
               'surveyType':'tokyo-road-tree'}
            if height is not None:p['height']=height
            if crown is not None:p['crownSpread']=crown;p['crownSource']='tokyo-road-tree'
            if circumference is not None:p['trunk']=round(circumference/(100*math.pi),3)
            if not p.get('height') or not p.get('species'):continue
            points.append(p)
    return {'center':center,'size':size,'vegetation':points,'credit':CREDIT,'sources':[URL,CATALOG],
            'sourceSha256':checksum,'imported':'offline clipped, local metre coordinate conversion'}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv',type=Path);parser.add_argument('raw',type=Path);parser.add_argument('out',type=Path)
    args=parser.parse_args()
    if args.raw.resolve()==args.out.resolve():parser.error('choose a separate output; input is not overwritten')
    raw=json.loads(args.raw.read_text());layer=clip(args.csv,raw)
    if layer['vegetation']:
        raw.setdefault('regional',{})['streetTrees']=layer
    args.out.write_text(json.dumps(raw,ensure_ascii=False,separators=(',',':')))
    print(f"{args.raw.name}: {len(layer['vegetation'])} tall survey records (not guaranteed renderable)")

if __name__=='__main__':main()
