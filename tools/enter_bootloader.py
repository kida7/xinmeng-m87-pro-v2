"""Puts an M87 Pro V2 with factory firmware into its bootloader (0C45:7040) without opening the case.
Windows, run as administrator, needs usbipd-win (https://github.com/dorssel/usbipd-win). Writes nothing to flash.
Unplug and replug the keyboard to go back. usage: python tools/enter_bootloader.py"""
import socket,struct,subprocess,time,re
X=r'C:\Program Files\usbipd-win\usbipd.exe'
def run(*a):
    r=subprocess.run([X,*a],capture_output=True,text=True,timeout=20); return (r.stdout+r.stderr).strip()
def busid(*ids):
    for l in run('list').splitlines():
        m=re.match(r'\s*(\d+-\d+)\s+([0-9a-f]{4}:[0-9a-f]{4})',l,re.I)
        if m and m[2].lower() in ids: return m[1],m[2].lower()
    return None
BL=("0c45:7040","0c45:7900","0c45:7160","0c45:7010","0c45:7120","0c45:7140","0c45:7220")
class Dev:
    def __init__(s,b):
        s.k=socket.create_connection(('127.0.0.1',3240),5); s.k.settimeout(4); s.q=0
        s.k.sendall(struct.pack('>HHI32s',0x0111,0x8003,0,b.encode()))
        v,c,st=struct.unpack('>HHI',s.rx(8))
        if st: raise OSError('import status %d'%st)
        d=s.rx(312); s.id=(struct.unpack('>I',d[288:292])[0]<<16)|struct.unpack('>I',d[292:296])[0]
    def rx(s,n):
        b=b''
        while len(b)<n:
            x=s.k.recv(n-len(b))
            if not x: raise ConnectionError('closed')
            b+=x
        return b
    def ctl(s,rt,rq,val,idx,data=b'',n=0):
        i=bool(rt&0x80); L=n if i else len(data); s.q+=1
        s.k.sendall(struct.pack('>IIIII',1,s.q,s.id,int(i),0)+struct.pack('>IIIII',0,L,0,0,0)+struct.pack('<BBHHH',rt,rq,val,idx,L)+(b'' if i else data))
        h=struct.unpack('>IIIIIiIIII8x',s.rx(48)); return h[5],(s.rx(h[6]) if i and h[6] else b'')
MAGIC=bytes.fromhex('AA42895AFF7162CC')
r=busid('0c45:8006')
if busid(*BL): raise SystemExit('already in the bootloader')
if not r: raise SystemExit('keyboard not found: plug it in with the USB cable')
print(run('bind','--force','--busid',r[0])); time.sleep(2)
try:
    d=Dev(r[0])
    d.ctl(0,9,1,0)                                              # SET_CONFIGURATION 1
    print('sent, status',d.ctl(0x21,9,0x300,0,MAGIC.ljust(64,b'\0'))[0])  # SET_REPORT, feature, interface 0
    time.sleep(1.5); d.k.close()
finally: print(run('unbind','--busid',r[0]))
for _ in range(10):
    b=busid(*BL)
    if b: print('bootloader:',b[1]); break
    time.sleep(1)
else: print('the keyboard did not change to its bootloader')
