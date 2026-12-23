import ctypes as C, ctypes.wintypes as W
k,h,s=C.WinDLL("kernel32",use_last_error=True),C.WinDLL("hid"),C.WinDLL("setupapi")
class GUID(C.Structure): _fields_=[("a",W.DWORD),("b",W.WORD),("c",W.WORD),("d",C.c_ubyte*8)]
class IFACE(C.Structure): _fields_=[("cb",W.DWORD),("g",GUID),("f",W.DWORD),("r",C.c_void_p)]
class OVL(C.Structure): _fields_=[("i",C.c_void_p),("ih",C.c_void_p),("o",C.c_uint64),("ev",W.HANDLE)]
class ATTR(C.Structure): _fields_=[("s",W.ULONG),("v",W.USHORT),("p",W.USHORT),("r",W.USHORT)]
V=C.c_void_p
s.SetupDiGetClassDevsW.restype=V
s.SetupDiGetClassDevsW.argtypes=[V,V,V,W.DWORD]
s.SetupDiEnumDeviceInterfaces.argtypes=[V,V,V,W.DWORD,V]
s.SetupDiGetDeviceInterfaceDetailW.argtypes=[V,V,V,W.DWORD,V,V]
k.CreateFileW.restype=W.HANDLE; k.CreateFileW.argtypes=[W.LPCWSTR,W.DWORD,W.DWORD,V,W.DWORD,W.DWORD,W.HANDLE]
k.CreateEventW.restype=W.HANDLE; k.CreateEventW.argtypes=[V,W.BOOL,W.BOOL,V]
for f in (k.ReadFile,k.WriteFile): f.argtypes=[W.HANDLE,V,W.DWORD,V,V]
k.GetOverlappedResult.argtypes=[W.HANDLE,V,V,W.BOOL]; k.WaitForSingleObject.argtypes=[W.HANDLE,W.DWORD]
k.CancelIoEx.argtypes=[W.HANDLE,V]; k.CloseHandle.argtypes=[W.HANDLE]
h.HidD_GetPreparsedData.argtypes=[W.HANDLE,V]; h.HidP_GetCaps.argtypes=[V,V]; h.HidD_GetAttributes.argtypes=[W.HANDLE,V]
for n in ("HidD_GetProductString","HidD_GetManufacturerString"): getattr(h,n).argtypes=[W.HANDLE,V,W.ULONG]
def paths():
    g=GUID(); h.HidD_GetHidGuid(C.byref(g)); d=s.SetupDiGetClassDevsW(C.byref(g),None,None,0x12); i=0
    while True:
        x=IFACE(); x.cb=C.sizeof(x)
        if not s.SetupDiEnumDeviceInterfaces(d,None,C.byref(g),i,C.byref(x)): return
        b=C.create_string_buffer(2048); C.cast(b,C.POINTER(W.DWORD))[0]=8
        s.SetupDiGetDeviceInterfaceDetailW(d,C.byref(x),b,2048,None,None); yield C.wstring_at(C.addressof(b)+4); i+=1
def io(f,call,buf,ms):
    o=OVL(); o.ev=k.CreateEventW(None,True,False,None); n=W.DWORD()
    ok=call(f,buf,len(buf),None,C.byref(o)); e=C.get_last_error()
    if not ok and e!=997: return "err%d"%e
    to=k.WaitForSingleObject(o.ev,ms)
    if to: k.CancelIoEx(f,C.byref(o))
    k.GetOverlappedResult(f,C.byref(o),C.byref(n),True); k.CloseHandle(o.ev)
    return None if to else bytes(buf)[:n.value]

for p in paths():
    if "vid_0c45&pid_8006" not in p.lower(): continue
    f=k.CreateFileW(p,0,3,None,3,0,None)
    if f in (None,W.HANDLE(-1).value): continue
    q,c=V(),(W.WORD*32)(); h.HidD_GetPreparsedData(f,C.byref(q)); h.HidP_GetCaps(q,c)
    b=C.create_unicode_buffer(127); h.HidD_GetProductString(f,b,254); k.CloseHandle(f)
    print("up %04x u %04x in %d out %d"%(c[1],c[0],c[2],c[3]),b.value)
    if c[1]!=0xff60: continue
    f=k.CreateFileW(p,0xC0000000,3,None,3,0x40000000,None)
    def ask(*cmd):
        io(f,k.WriteFile,C.create_string_buffer(bytes([0,*cmd]).ljust(33,b"\0"),33),500)
        for _ in range(4):
            r=io(f,k.ReadFile,C.create_string_buffer(33),600)
            if isinstance(r,bytes) and r[1]==cmd[0]: return r[1:]
    r=ask(1); print("VIA protocol",r and r[1:3].hex())
    if not r: continue
    n=ask(0x11)[1]; print("layers",n,"macros",ask(0x0c)[1],"macro buf",int.from_bytes(ask(0x0d)[1:3],"big"))
    size=n*6*17*2; km=b""
    while len(km)<size:
        a=len(km); L=min(28,size-a); km+=ask(0x12,a>>8,a&255,L)[4:4+L]
    for y in range(min(n,2)):
        print("layer",y)
        for r_ in range(6): print("  "," ".join(km[(y*102+r_*17+x)*2:(y*102+r_*17+x)*2+2].hex() for x in range(17)))
