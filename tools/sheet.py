import sys;from PIL import Image
o=sys.argv[1];n=sys.argv[3:];i=[Image.open(f'{o}/{x}.png') for x in n];w=i[0].width;h=max(a.height for a in i);s=Image.new('RGB',((w+8)*len(i),h),'#888')
for k,a in enumerate(i): s.paste(a,(k*(w+8),0))
s.save(f'{o}/{sys.argv[2]}.png')
